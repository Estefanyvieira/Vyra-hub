import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("A configuração segura do servidor está incompleta.");
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export async function DELETE(request: NextRequest) {
  let supabase: ReturnType<typeof adminClient>;
  try {
    supabase = adminClient();
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Erro de configuração.", 500);
  }

  const authorization = request.headers.get("authorization");
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return fail("Sessão não encontrada. Entre novamente.", 401);

  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) return fail("Sua sessão é inválida ou expirou. Entre novamente.", 401);
  if ((authData.user.email || "").toLowerCase() !== "estefanybuck001@gmail.com") return fail("Somente a proprietária da VYRA pode excluir empresas.", 403);

  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!anonKey || !supabaseUrl) return fail("A configuração segura do servidor está incompleta.", 500);

  // Usa a mesma validação autenticada e as mesmas políticas RLS do cadastro de empresas.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data: caller, error: callerError } = await userClient
    .from("profiles").select("role").eq("id", authData.user.id).single();
  if (callerError || caller?.role !== "admin") {
    return fail("Apenas a administração da VYRA pode excluir empresas.", 403);
  }

  const clientId = request.nextUrl.searchParams.get("clientId") || "";
  if (!uuidPattern.test(clientId)) return fail("A empresa selecionada é inválida.", 400);

  // A carteira administrativa e o cadastro usam o cliente autenticado.
  // Fazemos a identificação com a mesma sessão que carrega a lista na tela.
  const { data: client, error: clientError } = await userClient
    .from("clients").select("id, name").eq("id", clientId).maybeSingle();
  if (clientError) {
    console.error("Erro ao localizar empresa para exclusão:", clientError);
    return fail("Não foi possível consultar o cadastro da empresa. Tente novamente.", 500);
  }
  if (!client) return fail("A empresa não foi encontrada na carteira administrativa. Atualize a página e tente novamente.", 404);

  const { data: profiles, error: profilesError } = await userClient
    .from("profiles").select("id").eq("client_id", clientId).eq("role", "client");
  if (profilesError) {
    console.error("Erro ao consultar acessos vinculados à empresa:", profilesError);
    return fail("Não foi possível consultar os acessos vinculados à empresa. Nenhum dado foi removido.", 500);
  }

  // A exclusão da empresa remove em cascata os dados relacionados no banco.
  const { error: deleteClientError } = await userClient.from("clients").delete().eq("id", clientId);
  if (deleteClientError) {
    console.error("Erro do banco ao excluir empresa:", {
      code: deleteClientError.code,
      message: deleteClientError.message,
      details: deleteClientError.details,
      hint: deleteClientError.hint,
    });
    const detail = deleteClientError.code === "23503"
      ? "Há registros relacionados que ainda impedem a exclusão."
      : "O banco de dados recusou a operação.";
    const diagnostic = deleteClientError.message ? ` Detalhe: ${deleteClientError.message}` : "";
    return fail(`Não foi possível excluir a empresa. ${detail} Nenhum dado foi removido. Código: ${deleteClientError.code || "não informado"}.${diagnostic}`, 500);
  }

  const cleanupWarnings: string[] = [];

  // Remove também as contas de autenticação; os perfis já foram removidos em cascata.
  for (const profile of profiles || []) {
    const { error } = await supabase.auth.admin.deleteUser(profile.id);
    if (error) cleanupWarnings.push("Um dos acessos antigos não pôde ser removido da autenticação.");
  }

  // Remove os arquivos da logo armazenados na pasta da empresa.
  const { data: logoFiles, error: listError } = await supabase.storage
    .from("client-logos").list(clientId, { limit: 100 });
  if (listError) {
    cleanupWarnings.push("Os arquivos da logo não puderam ser removidos automaticamente.");
  } else if (logoFiles?.length) {
    const paths = logoFiles.filter((file) => file.name).map((file) => `${clientId}/${file.name}`);
    if (paths.length) {
      const { error } = await supabase.storage.from("client-logos").remove(paths);
      if (error) cleanupWarnings.push("Os arquivos da logo não puderam ser removidos automaticamente.");
    }
  }

  return NextResponse.json({
    success: true,
    message: `A empresa ${client.name} foi excluída.`,
    warnings: cleanupWarnings,
  });
}
