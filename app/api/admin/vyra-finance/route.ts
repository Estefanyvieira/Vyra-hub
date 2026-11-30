import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
function fail(message: string, status = 400) { return NextResponse.json({ error: message }, { status }); }
function serverClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("A configuração segura do servidor está incompleta.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}
async function authorize(request: NextRequest) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || "";
  if (!token) return { error: fail("Sessão não encontrada. Entre novamente.", 401) };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !anonKey || !secretKey) return { error: fail("A configuração de autenticação do servidor está incompleta.", 500) };

  // Valida o token com o cliente administrativo, seguindo o padrão já utilizado
  // nas demais rotas protegidas do VYRA HUB.
  // Validação direta pelo endpoint REST do Supabase Auth.
  // Evita depender de uma sessão local no cliente supabase-js do servidor.
  const authResponse = await fetch(`${url}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });
  const authData = await authResponse.json().catch(() => null);
  if (!authResponse.ok || !authData?.id) {
    const detail = typeof authData?.message === "string"
      ? authData.message
      : typeof authData?.msg === "string" ? authData.msg : "Token não reconhecido pelo Supabase Auth.";
    console.error("VYRA finance auth REST validation failed:", {
      status: authResponse.status,
      message: detail,
      code: authData?.code || null,
    });
    return { error: fail("Falha ao validar sua sessão (" + authResponse.status + "): " + detail + ". Entre novamente.", 401) };
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const { data: profile, error: profileError } = await userClient
    .from("profiles").select("role,full_name").eq("id", authData.id).maybeSingle();
  if (profileError) return { error: fail("Falha ao consultar seu próprio perfil: " + profileError.message, 500) };
  if (!profile || profile.role !== "admin") return { error: fail("Acesso negado: seu perfil não está configurado como administrador.", 403) };

  return { sb: serverClient(), user: { id: authData.id, email: authData.email }, profile };
}

export async function GET(request: NextRequest) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;
    const [entries, receipts] = await Promise.all([
      auth.sb.from("vyra_financial_entries").select("*").order("occurred_at", { ascending: false }).limit(1000),
      auth.sb.from("financial_transactions").select("id,description,amount,paid_at,created_at,clients(name)").eq("status", "paid").order("paid_at", { ascending: false }).limit(1000),
    ]);
    if (entries.error) return fail(entries.error.message, 500);
    if (receipts.error) return fail(receipts.error.message, 500);
    const clientIncome = (receipts.data || []).map((r: any) => ({
      id: "client-" + r.id, direction: "income", category: "Recebimento de cliente",
      description: (r.clients?.name ? r.clients.name + " — " : "") + r.description,
      amount: Number(r.amount), occurred_at: r.paid_at || r.created_at,
      launched_by_name: "Registro de recebimento do módulo Financeiro",
      source: "client_payment",
    }));
    const manual = (entries.data || []).map((r: any) => ({ ...r, source: "manual" }));
    return NextResponse.json({ entries: [...manual, ...clientIncome].sort((a: any,b: any) => Date.parse(b.occurred_at)-Date.parse(a.occurred_at)), profileName: auth.profile.full_name || "", canDelete: (auth.user.email || "").toLowerCase() === "estefanybuck001@gmail.com" });
  } catch (error) { return fail(error instanceof Error ? error.message : "Não foi possível carregar o extrato.", 500); }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;
    const body = await request.json();
    const direction = body.direction === "income" ? "income" : body.direction === "expense" ? "expense" : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const amount = Number(String(body.amount ?? "").replace(",", "."));
    const launchedByName = typeof body.launchedByName === "string" ? body.launchedByName.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!direction || !category || category.length > 100) return fail("Selecione o tipo e a categoria do lançamento.");
    if (!description || description.length > 240) return fail("Informe uma descrição de até 240 caracteres.");
    if (!Number.isFinite(amount) || amount <= 0) return fail("Informe um valor válido maior que zero.");
    if (!launchedByName || launchedByName.length > 120) return fail("Informe o nome de quem está realizando o lançamento.");
    if (password.length < 8) return fail("Informe a senha da sua conta para confirmar o lançamento.");
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!anonKey) return fail("A configuração de autenticação do servidor está incompleta.", 500);
    const verifier = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: verified, error: verifyError } = await verifier.auth.signInWithPassword({ email: auth.user.email || "", password });
    await verifier.auth.signOut({ scope: "local" });
    if (verifyError || verified.user?.id !== auth.user.id) return fail("A senha não confere com a conta conectada. O lançamento não foi salvo.", 401);
    const { data, error } = await auth.sb.from("vyra_financial_entries").insert({
      direction, category, description, amount, occurred_at: new Date().toISOString(),
      launched_by_name: launchedByName, launched_by_user_id: auth.user.id,
    }).select("*").single();
    if (error) return fail(error.message, 500);
    return NextResponse.json({ entry: data });
  } catch (error) { return fail(error instanceof Error ? error.message : "Não foi possível salvar o lançamento.", 500); }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await authorize(request);
    if ("error" in auth) return auth.error;
    if ((auth.user.email || "").toLowerCase() !== "estefanybuck001@gmail.com") return fail("Somente a proprietária da VYRA pode excluir registros.", 403);
    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!id) return fail("Identifique o lançamento que deseja excluir.");
    if (password.length < 8) return fail("Confirme sua senha para excluir o lançamento.");
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!anonKey) return fail("A configuração de autenticação do servidor está incompleta.", 500);
    const verifier = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: verified, error: verifyError } = await verifier.auth.signInWithPassword({ email: auth.user.email || "", password });
    await verifier.auth.signOut({ scope: "local" });
    if (verifyError || verified.user?.id !== auth.user.id) return fail("A senha não confere. O lançamento não foi excluído.", 401);
    const { error } = await auth.sb.from("vyra_financial_entries").delete().eq("id", id);
    if (error) return fail(error.message, 500);
    return NextResponse.json({ success: true });
  } catch (error) { return fail(error instanceof Error ? error.message : "Não foi possível excluir o lançamento.", 500); }
}
