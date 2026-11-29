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
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/, "") || "";
  if (!token) return { error: fail("Sessão não encontrada. Entre novamente.", 401) };
  const sb = serverClient();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return { error: fail("Sua sessão expirou. Entre novamente.", 401) };
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!anonKey) return { error: fail("A configuração de autenticação do servidor está incompleta.", 500) };
  // Consulta o perfil usando o token da própria sessão, respeitando a política
  // de leitura do perfil do usuário (id = auth.uid()).
  const userClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: profile, error: profileError } = await userClient
    .from("profiles").select("role,full_name").eq("id", data.user.id).maybeSingle();
  if (profileError) return { error: fail("Não foi possível validar seu perfil de acesso: " + profileError.message, 500) };
  if (profile?.role !== "admin") return { error: fail("O perfil conectado não está identificado como administrador da VYRA. Confira o cadastro em profiles.", 403) };
  return { sb, user: data.user, profile };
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
    return NextResponse.json({ entries: [...manual, ...clientIncome].sort((a: any,b: any) => Date.parse(b.occurred_at)-Date.parse(a.occurred_at)), profileName: auth.profile.full_name || "" });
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
    await verifier.auth.signOut();
    if (verifyError || verified.user?.id !== auth.user.id) return fail("A senha não confere com a conta conectada. O lançamento não foi salvo.", 401);
    const { data, error } = await auth.sb.from("vyra_financial_entries").insert({
      direction, category, description, amount, occurred_at: new Date().toISOString(),
      launched_by_name: launchedByName, launched_by_user_id: auth.user.id,
    }).select("*").single();
    if (error) return fail(error.message, 500);
    return NextResponse.json({ entry: data });
  } catch (error) { return fail(error instanceof Error ? error.message : "Não foi possível salvar o lançamento.", 500); }
}
