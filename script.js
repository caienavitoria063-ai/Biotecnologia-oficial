/* =========================================================
   Biotech. — login e cadastro (versão de demonstração)
   Os dados ficam só no navegador (localStorage). Para cobrar de
   verdade é preciso um servidor e um serviço de pagamento.
   ========================================================= */

const PLANOS = {
  bronze:   { nome: "Bronze",   preco: 149.90, capacidade: "Até 3 hectares · 12 hastes" },
  prata:    { nome: "Prata",    preco: 249.90, capacidade: "Até 5 hectares · 20 hastes" },
  diamante: { nome: "Diamante", preco: 399.90, capacidade: "Monitoramento de até 10 hectares" }
};

const CHAVE_USUARIOS = "biotech_usuarios";
const CHAVE_SESSAO   = "biotech_sessao";
const CHAVE_ADMIN    = "biotech_sessao_admin";
const ehAdmin = email => /@biotech\.com$/i.test(email);

/* ---------- utilidades ---------- */
function lerUsuarios() {
  try { return JSON.parse(localStorage.getItem(CHAVE_USUARIOS)) || []; }
  catch { return []; }
}
function salvarUsuarios(lista) {
  try { localStorage.setItem(CHAVE_USUARIOS, JSON.stringify(lista)); } catch {}
}

async function gerarHash(texto) {
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  return btoa(unescape(encodeURIComponent(texto))); // alternativa simples (só demonstração)
}

const moeda = valor => valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const soDigitos = texto => texto.replace(/\D/g, "");

/* ---------- mensagens de erro ---------- */
function setErro(input, mensagem) {
  const campo = input.closest(".campo");
  if (!campo) return;
  const aviso = campo.querySelector(".erro");
  if (mensagem) {
    campo.classList.add("campo--erro");
    aviso.textContent = mensagem;
    input.setAttribute("aria-invalid", "true");
  } else {
    campo.classList.remove("campo--erro");
    aviso.textContent = "";
    input.removeAttribute("aria-invalid");
  }
}

/* ---------- mostrar / ocultar senha ---------- */
document.querySelectorAll(".ver-senha").forEach(botao => {
  botao.addEventListener("click", () => {
    const campo = document.getElementById(botao.dataset.alvo);
    const mostrar = campo.type === "password";
    campo.type = mostrar ? "text" : "password";
    botao.textContent = mostrar ? "Ocultar" : "Mostrar";
    botao.setAttribute("aria-label", mostrar ? "Ocultar senha" : "Mostrar senha");
  });
});

/* =========================================================
   LOGIN
   ========================================================= */
const formLogin = document.getElementById("form-login");

if (formLogin) {
  const painelLogin    = document.getElementById("painel-login");
  const painelBemVindo = document.getElementById("painel-bemvindo");
  const erroGeral      = document.getElementById("login-erro-geral");
  const inputEmail     = document.getElementById("login-email");
  const inputSenha     = document.getElementById("login-senha");

  function mostrarBemVindo(usuario) {
    // Depois de entrar, o cliente vai para o painel
    location.href = "painel.html";
    return;

    const primeiroNome = usuario.nome.split(" ")[0];
    document.getElementById("bemvindo-titulo").textContent = "Olá, " + primeiroNome + "!";
    const plano = PLANOS[usuario.plano];
    document.getElementById("bemvindo-texto").textContent =
      plano ? "Seu plano atual é o " + plano.nome + " (" + plano.capacidade + ")." : "Você entrou na sua conta.";
    painelLogin.hidden = true;
    painelBemVindo.hidden = false;
  }

  // Se já estiver conectado, vai direto para o painel certo
  try {
    const admin = JSON.parse(sessionStorage.getItem(CHAVE_ADMIN));
    if (admin && ehAdmin(admin.email)) location.href = "admin.html";
  } catch {}
  try {
    const sessao = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO));
    if (sessao) {
      const usuario = lerUsuarios().find(u => u.email === sessao.email);
      if (usuario) mostrarBemVindo(usuario);
    }
  } catch {}

  formLogin.addEventListener("submit", async evento => {
    evento.preventDefault();
    erroGeral.hidden = true;

    const email = inputEmail.value.trim().toLowerCase();
    const senha = inputSenha.value;
    let ok = true;

    // PROTÓTIPO: só exige que os campos não estejam vazios
    if (!email) { setErro(inputEmail, "Digite seu e-mail."); ok = false; }
    else setErro(inputEmail, "");

    if (!senha) { setErro(inputSenha, "Digite sua senha."); ok = false; }
    else setErro(inputSenha, "");

    if (!ok) return;

    // Equipe Biotech (e-mail @biotech.com) entra na área administrativa
    if (ehAdmin(email)) {
      try {
        sessionStorage.removeItem(CHAVE_SESSAO);
        sessionStorage.setItem(CHAVE_ADMIN, JSON.stringify({ email }));
      } catch {}
      location.href = "admin.html";
      return;
    }

    const hash = await gerarHash(senha);
    const usuario = lerUsuarios().find(u => u.email === email && u.senhaHash === hash);

    if (!usuario) {
      erroGeral.textContent = "E-mail ou senha incorretos. Se ainda não tem conta, escolha um plano para se cadastrar.";
      erroGeral.hidden = false;
      return;
    }

    try {
      sessionStorage.removeItem(CHAVE_ADMIN);
      sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify({ email: usuario.email }));
    } catch {}
    mostrarBemVindo(usuario);
  });

  document.getElementById("botao-sair").addEventListener("click", () => {
    try { sessionStorage.removeItem(CHAVE_SESSAO); } catch {}
    formLogin.reset();
    painelBemVindo.hidden = true;
    painelLogin.hidden = false;
  });
}

/* =========================================================
   CADASTRO + PAGAMENTO
   ========================================================= */
const formCadastro = document.getElementById("form-cadastro");

if (formCadastro) {
  const campo = id => document.getElementById(id);

  /* ----- resumo do plano ----- */
  const radiosPlano = formCadastro.querySelectorAll('input[name="plano"]');

  function atualizarResumo() {
    const marcado = formCadastro.querySelector('input[name="plano"]:checked');
    const plano = marcado ? PLANOS[marcado.value] : null;
    campo("resumo-plano").textContent      = plano ? plano.nome : "Escolha um plano";
    campo("resumo-capacidade").textContent = plano ? plano.capacidade : "Selecione uma das opções ao lado.";
    campo("resumo-preco").textContent      = plano ? moeda(plano.preco) + " / mês" : "—";
    campo("resumo-total").textContent      = plano ? moeda(plano.preco) : "—";
    if (plano) campo("erro-plano").classList.remove("visivel");
  }
  radiosPlano.forEach(r => r.addEventListener("change", atualizarResumo));

  // Plano vindo do link (cadastro.html?plano=prata)
  const planoDaUrl = new URLSearchParams(location.search).get("plano");
  if (planoDaUrl && PLANOS[planoDaUrl]) {
    formCadastro.querySelector('input[name="plano"][value="' + planoDaUrl + '"]').checked = true;
  }
  atualizarResumo();

  /* ----- abas de pagamento ----- */
  const radiosPag = formCadastro.querySelectorAll('input[name="pagamento"]');
  function atualizarPagamento() {
    const metodo = formCadastro.querySelector('input[name="pagamento"]:checked').value;
    document.querySelectorAll(".painel-pag").forEach(p => { p.hidden = p.dataset.painel !== metodo; });
  }
  radiosPag.forEach(r => r.addEventListener("change", atualizarPagamento));
  atualizarPagamento();

  /* ----- máscaras ----- */
  campo("cpf").addEventListener("input", e => {
    const d = soDigitos(e.target.value).slice(0, 11);
    e.target.value = d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  });
  campo("cartao-numero").addEventListener("input", e => {
    e.target.value = soDigitos(e.target.value).slice(0, 19).replace(/(\d{4})(?=\d)/g, "$1 ");
  });
  campo("cartao-validade").addEventListener("input", e => {
    const d = soDigitos(e.target.value).slice(0, 4);
    e.target.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
  });
  campo("cartao-cvv").addEventListener("input", e => {
    e.target.value = soDigitos(e.target.value).slice(0, 4);
  });
  campo("cartao-nome").addEventListener("input", e => {
    e.target.value = e.target.value.toUpperCase();
  });

  // Limpa o erro de cada campo ao digitar
  formCadastro.querySelectorAll(".campo input").forEach(i =>
    i.addEventListener("input", () => setErro(i, ""))
  );

  /* ----- validação ----- */
  function validar() {
    // PROTÓTIPO: aceita qualquer valor (e-mail, CPF, cartão, validade, etc.).
    // Só exige que o plano esteja escolhido e que os campos visíveis não fiquem vazios.
    const erros = [];
    const falha = (input, msg) => { setErro(input, msg); erros.push(input); };
    const exigir = (id, msg) => {
      const input = campo(id);
      if (!input.value.trim()) falha(input, msg); else setErro(input, "");
    };

    const plano = formCadastro.querySelector('input[name="plano"]:checked');
    const erroPlano = campo("erro-plano");
    if (!plano) {
      erroPlano.textContent = "Escolha um plano para continuar.";
      erroPlano.classList.add("visivel");
      erros.push(radiosPlano[0]);
    } else erroPlano.classList.remove("visivel");

    exigir("nome", "Digite seu nome.");
    exigir("email", "Digite um e-mail.");
    exigir("cpf", "Digite um CPF.");
    exigir("senha", "Digite uma senha.");
    exigir("senha2", "Confirme a senha.");

    const metodo = formCadastro.querySelector('input[name="pagamento"]:checked').value;
    if (metodo === "cartao") {
      exigir("cartao-numero", "Digite o número do cartão.");
      exigir("cartao-nome", "Digite o nome no cartão.");
      exigir("cartao-validade", "Digite a validade.");
      exigir("cartao-cvv", "Digite o código de segurança.");
    }

    if (erros.length) erros[0].focus();
    return erros.length === 0;
  }

  /* ----- envio ----- */
  formCadastro.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (!validar()) return;

    const email = campo("email").value.trim().toLowerCase();
    const usuarios = lerUsuarios();

    if (ehAdmin(email)) {
      setErro(campo("email"), "Este domínio é reservado à equipe Biotech. Use outro e-mail.");
      campo("email").focus();
      return;
    }

    if (usuarios.some(u => u.email === email)) {
      setErro(campo("email"), "Este e-mail já tem cadastro. Entre na sua conta.");
      campo("email").focus();
      return;
    }

    const botao = campo("botao-finalizar");
    botao.disabled = true;
    botao.textContent = "Processando…";

    const planoEscolhido = formCadastro.querySelector('input[name="plano"]:checked').value;
    const metodo = formCadastro.querySelector('input[name="pagamento"]:checked').value;
    const senhaHash = await gerarHash(campo("senha").value);

    // Simula o tempo de processamento do pagamento
    await new Promise(r => setTimeout(r, 1200));

    // Nunca guardamos dados de cartão
    usuarios.push({
      nome: campo("nome").value.trim(),
      email,
      cpf: soDigitos(campo("cpf").value),
      senhaHash,
      plano: planoEscolhido,
      pagamento: metodo,
      criadoEm: new Date().toISOString()
    });
    salvarUsuarios(usuarios);

    const plano = PLANOS[planoEscolhido];
    const textoMetodo = { cartao: "cartão", pix: "Pix", boleto: "boleto" }[metodo];
    campo("sucesso-titulo").textContent = "Bem-vindo à Biotech., " + campo("nome").value.trim().split(" ")[0] + "!";
    campo("sucesso-texto").textContent =
      "Sua conta foi criada com o plano " + plano.nome + " (" + moeda(plano.preco) + " por mês), " +
      "com pagamento por " + textoMetodo + ". Este é um ambiente de demonstração: nenhuma cobrança real foi feita.";

    document.querySelector(".auth-grade").hidden = true;
    campo("area-sucesso").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}