const form = document.getElementById("form");
const descricao = document.getElementById("descricao");
const valor = document.getElementById("valor");
const categoria = document.getElementById("categoria");
const data = document.getElementById("data");
const lista = document.getElementById("lista");
const contador = document.getElementById("contador");
const limpar = document.getElementById("limpar");
const filtros = document.getElementById("filtros");
const categoriasBox = document.getElementById("categorias");

const saldoEl = document.getElementById("saldo");
const entradasEl = document.getElementById("entradas");
const saidasEl = document.getElementById("saidas");

let filtroAtual = "todos";
let lancamentos = [];
let compras = [];
let boletos = [];

// Os valores são guardados em CENTAVOS (números inteiros)
// para evitar erros de arredondamento como 0.1 + 0.2.

// ---------- Ajudas ----------

function formatarMoeda(centavos) {
    return (centavos / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
    });
}

function formatarData(texto) {
    // texto vem como "2026-11-29"
    const [ano, mes, dia] = texto.split("-");
    return dia + "/" + mes + "/" + ano;
}

function hoje() {
    const d = new Date();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + mes + "-" + dia;
}

// =================================
// CRIPTOGRAFIA (senha opcional)
// =================================
// Com senha ativada, os lançamentos são criptografados com AES-GCM.
// A chave é gerada a partir da senha (PBKDF2) e fica só na memória:
// a senha em si nunca é guardada em lugar nenhum.

// INICIO_CRIPTO
const codificador = new TextEncoder();
const decodificador = new TextDecoder();

function paraBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let texto = "";
    for (let i = 0; i < bytes.length; i++) {
        texto += String.fromCharCode(bytes[i]);
    }
    return btoa(texto);
}

function deBase64(texto) {
    const binario = atob(texto);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) {
        bytes[i] = binario.charCodeAt(i);
    }
    return bytes;
}

async function derivarChave(senha, salt) {
    const base = await crypto.subtle.importKey(
        "raw", codificador.encode(senha), "PBKDF2", false, ["deriveKey"]
    );

    return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: salt, iterations: 250000, hash: "SHA-256" },
        base,
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"]
    );
}

async function cifrar(chave, objeto, salt) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv: iv },
        chave,
        codificador.encode(JSON.stringify(objeto))
    );

    return {
        salt: paraBase64(salt),
        iv: paraBase64(iv),
        dados: paraBase64(bytes)
    };
}

async function decifrar(chave, pacote) {
    const bytes = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: deBase64(pacote.iv) },
        chave,
        deBase64(pacote.dados)
    );

    return JSON.parse(decodificador.decode(bytes));
}
// FIM_CRIPTO

const temCripto = !!(window.crypto && window.crypto.subtle);

let chave = null;      // chave da sessão (só existe com a senha digitada)
let saltAtual = null;

// ---------- Armazenamento no navegador ----------

function lerPacote() {
    try {
        return JSON.parse(localStorage.getItem("protecao"));
    } catch {
        return null;
    }
}

function carregar() {
    try {
        return JSON.parse(localStorage.getItem("lancamentos")) || [];
    } catch {
        return [];
    }
}

function lerExtras() {
    try {
        const e = JSON.parse(localStorage.getItem("extras")) || {};
        compras = e.compras || [];
        boletos = e.boletos || [];
    } catch {
        compras = [];
        boletos = [];
    }
}

async function gravar() {
    try {
        if (chave) {
            const pacote = await cifrar(chave, { lancamentos, compras, boletos }, saltAtual);
            localStorage.setItem("protecao", JSON.stringify(pacote));
            localStorage.removeItem("lancamentos");
            localStorage.removeItem("extras");
        } else {
            localStorage.setItem("lancamentos", JSON.stringify(lancamentos));
            localStorage.setItem("extras", JSON.stringify({ compras, boletos }));
            localStorage.removeItem("protecao");
        }
    } catch {
        // se o navegador bloquear, continua funcionando até recarregar
    }
}

// Fila: garante que os salvamentos acontecem na ordem certa
let fila = Promise.resolve();

function salvar() {
    fila = fila.then(gravar);
    return fila;
}

// ---------- Resumo e categorias ----------

function renderResumo() {
    let entradas = 0;
    let saidas = 0;

    movimentosResumo().forEach(l => {
        if (l.tipo === "entrada") entradas += l.valor;
        else saidas += l.valor;
    });

    const saldo = entradas - saidas;

    entradasEl.textContent = formatarMoeda(entradas);
    saidasEl.textContent = formatarMoeda(saidas);
    saldoEl.textContent = formatarMoeda(saldo);
    saldoEl.className = saldo < 0 ? "negativo" : "";
}

function renderCategorias() {
    categoriasBox.innerHTML = "";

    const totais = {};
    let totalSaidas = 0;

    lancamentos
        .filter(l => l.tipo === "saida")
        .forEach(l => {
            totais[l.categoria] = (totais[l.categoria] || 0) + l.valor;
            totalSaidas += l.valor;
        });

    const ordenadas = Object.entries(totais).sort((a, b) => b[1] - a[1]);

    if (ordenadas.length === 0) {
        const vazio = document.createElement("p");
        vazio.className = "vazio";
        vazio.textContent = "Registre uma saída para ver o gráfico.";
        categoriasBox.appendChild(vazio);
        return;
    }

    ordenadas.forEach(([nome, total]) => {
        const porcento = Math.round((total / totalSaidas) * 100);

        const linha = document.createElement("div");
        linha.className = "cat-linha";

        const topo = document.createElement("div");
        topo.className = "cat-topo";

        const nomeEl = document.createElement("span");
        nomeEl.textContent = nome;

        const valorEl = document.createElement("strong");
        valorEl.textContent = formatarMoeda(total) + " · " + porcento + "%";

        topo.append(nomeEl, valorEl);

        const barra = document.createElement("div");
        barra.className = "barra";

        const preenchimento = document.createElement("div");
        preenchimento.style.width = porcento + "%";

        barra.appendChild(preenchimento);
        linha.append(topo, barra);
        categoriasBox.appendChild(linha);
    });
}

// ---------- Lista ----------

function renderLista() {
    lista.innerHTML = "";

    const visiveis = lancamentos
        .filter(l => filtroAtual === "todos" || l.tipo === filtroAtual)
        .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);

    if (visiveis.length === 0) {
        const vazio = document.createElement("li");
        vazio.className = "vazio";
        vazio.textContent = "Nenhum lançamento por aqui.";
        lista.appendChild(vazio);
    }

    visiveis.forEach(l => {
        const li = document.createElement("li");
        li.className = "item";

        const info = document.createElement("div");
        info.className = "item-info";

        const desc = document.createElement("div");
        desc.className = "item-desc";
        desc.textContent = l.descricao;

        const meta = document.createElement("div");
        meta.className = "item-meta";
        meta.textContent = l.categoria + " · " + formatarData(l.data);

        info.append(desc, meta);

        const valorEl = document.createElement("div");
        valorEl.className = "item-valor " + (l.tipo === "entrada" ? "positivo" : "negativo");
        valorEl.textContent = (l.tipo === "entrada" ? "+ " : "- ") + formatarMoeda(l.valor);

        const apagar = document.createElement("button");
        apagar.type = "button";
        apagar.className = "apagar";
        apagar.textContent = "✕";
        apagar.setAttribute("aria-label", "Apagar lançamento");
        apagar.addEventListener("click", () => {
            lancamentos = lancamentos.filter(x => x.id !== l.id);
            salvar();
            render();
        });

        li.append(info, valorEl, apagar);
        lista.appendChild(li);
    });

    contador.textContent = lancamentos.length === 1
        ? "1 lançamento"
        : lancamentos.length + " lançamentos";
}

function render() {
    renderResumo();
    renderCategorias();
    renderLista();
    renderExtras();
}

// ---------- Ações ----------

form.addEventListener("submit", (e) => {
    e.preventDefault();

    const texto = descricao.value.trim();
    const centavos = Math.round(parseFloat(valor.value) * 100);

    if (!texto || !centavos || centavos <= 0) return;

    const tipo = form.querySelector('input[name="tipo"]:checked').value;

    lancamentos.push({
        id: Date.now(),
        descricao: texto,
        valor: centavos,
        tipo: tipo,
        categoria: categoria.value,
        data: data.value
    });

    descricao.value = "";
    valor.value = "";
    descricao.focus();

    salvar();
    render();
});

filtros.addEventListener("click", (e) => {
    const botao = e.target.closest("button");
    if (!botao) return;

    filtroAtual = botao.dataset.filtro;
    filtros.querySelectorAll("button").forEach(b => b.classList.remove("ativo"));
    botao.classList.add("ativo");
    renderLista();
});

limpar.addEventListener("click", () => {
    if (lancamentos.length === 0) return;

    if (confirm("Apagar todos os lançamentos? Isso não pode ser desfeito.")) {
        lancamentos = [];
        compras = [];
        boletos = [];
        salvar();
        render();
    }
});

// =================================
// SENHA: TELAS E BOTÕES
// =================================

const blocoSeguranca = document.getElementById("bloco-seguranca");
const statusSenha = document.getElementById("status-senha");
const btnProteger = document.getElementById("btn-proteger");
const btnBloquear = document.getElementById("btn-bloquear");
const btnRemover = document.getElementById("btn-remover");

const telaBloqueio = document.getElementById("tela-bloqueio");
const formDesbloquear = document.getElementById("form-desbloquear");
const senhaDesbloquear = document.getElementById("senha-desbloquear");
const erroDesbloquear = document.getElementById("erro-desbloquear");
const esqueci = document.getElementById("esqueci");

const telaSenha = document.getElementById("tela-senha");
const formSenha = document.getElementById("form-senha");
const senhaNova = document.getElementById("senha-nova");
const senhaConfirma = document.getElementById("senha-confirma");
const erroSenha = document.getElementById("erro-senha");
const cancelarSenha = document.getElementById("cancelar-senha");

function atualizarSeguranca() {
    const protegido = !!chave;

    statusSenha.textContent = protegido
        ? "Protegido com senha. Os lançamentos ficam criptografados neste aparelho."
        : "Sem senha. Qualquer pessoa com acesso a este aparelho pode abrir o app.";

    btnProteger.hidden = protegido;
    btnBloquear.hidden = !protegido;
    btnRemover.hidden = !protegido;
}

function mostrarBloqueio() {
    document.body.classList.add("bloqueado");
    telaBloqueio.hidden = false;
    erroDesbloquear.hidden = true;
    senhaDesbloquear.value = "";
    senhaDesbloquear.focus();
}

function esconderBloqueio() {
    document.body.classList.remove("bloqueado");
    telaBloqueio.hidden = true;
}

function abrirTelaSenha() {
    formSenha.reset();
    erroSenha.hidden = true;
    telaSenha.hidden = false;
    senhaNova.focus();
}

function fecharTelaSenha() {
    formSenha.reset();
    telaSenha.hidden = true;
}

// Ativar a senha
btnProteger.addEventListener("click", abrirTelaSenha);
cancelarSenha.addEventListener("click", fecharTelaSenha);

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !telaSenha.hidden) fecharTelaSenha();
});

formSenha.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (senhaNova.value.length < 6) {
        erroSenha.textContent = "Use pelo menos 6 caracteres.";
        erroSenha.hidden = false;
        return;
    }

    if (senhaNova.value !== senhaConfirma.value) {
        erroSenha.textContent = "As senhas não são iguais.";
        erroSenha.hidden = false;
        return;
    }

    try {
        saltAtual = crypto.getRandomValues(new Uint8Array(16));
        chave = await derivarChave(senhaNova.value, saltAtual);
        await salvar();
        fecharTelaSenha();
        atualizarSeguranca();
    } catch {
        chave = null;
        erroSenha.textContent = "Não foi possível ativar a senha neste navegador.";
        erroSenha.hidden = false;
    }
});

// Desbloquear
formDesbloquear.addEventListener("submit", async (e) => {
    e.preventDefault();

    const pacote = lerPacote();
    if (!pacote) return;

    try {
        const salt = deBase64(pacote.salt);
        const novaChave = await derivarChave(senhaDesbloquear.value, salt);
        const dados = await decifrar(novaChave, pacote);

        chave = novaChave;
        saltAtual = salt;
        if (Array.isArray(dados)) {
            lancamentos = dados;
            compras = [];
            boletos = [];
        } else {
            lancamentos = dados.lancamentos || [];
            compras = dados.compras || [];
            boletos = dados.boletos || [];
        }

        senhaDesbloquear.value = "";
        esconderBloqueio();
        atualizarSeguranca();
        render();
    } catch {
        erroDesbloquear.textContent = "Senha incorreta.";
        erroDesbloquear.hidden = false;
        senhaDesbloquear.select();
    }
});

// Bloquear agora (tira os dados da tela e da memória)
btnBloquear.addEventListener("click", async () => {
    await fila;
    chave = null;
    saltAtual = null;
    lancamentos = [];
    compras = [];
    boletos = [];
    render();
    mostrarBloqueio();
});

// Remover a senha
btnRemover.addEventListener("click", async () => {
    if (!confirm("Remover a senha? Os lançamentos voltam a ficar sem proteção neste aparelho.")) return;

    chave = null;
    saltAtual = null;
    await salvar();
    atualizarSeguranca();
});

// Esqueci a senha: só dá para continuar apagando os dados
esqueci.addEventListener("click", () => {
    const apagar = confirm(
        "Sem a senha, não há como recuperar os lançamentos.\n\n" +
        "Para voltar a usar o app, é preciso apagar todos os dados deste aparelho.\n\n" +
        "Apagar tudo?"
    );

    if (!apagar) return;

    try {
        localStorage.removeItem("protecao");
        localStorage.removeItem("lancamentos");
        localStorage.removeItem("extras");
    } catch {}

    chave = null;
    saltAtual = null;
    lancamentos = [];
    compras = [];
    boletos = [];
    esconderBloqueio();
    atualizarSeguranca();
    render();
});

// =================================
// APLICATIVO (PWA)
// =================================

// Registra o service worker (permite usar sem internet)
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
    });
}

// Botão "Instalar app" (aparece quando o navegador permite instalar)
const botaoInstalar = document.getElementById("instalar");
let eventoInstalar = null;

window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    eventoInstalar = e;
    botaoInstalar.hidden = false;
});

botaoInstalar.addEventListener("click", async () => {
    if (!eventoInstalar) return;

    eventoInstalar.prompt();
    await eventoInstalar.userChoice;

    eventoInstalar = null;
    botaoInstalar.hidden = true;
});

window.addEventListener("appinstalled", () => {
    botaoInstalar.hidden = true;
});

// Aviso quando estiver sem internet
const avisoOffline = document.getElementById("aviso-offline");

function atualizarConexao() {
    avisoOffline.hidden = navigator.onLine;
}

window.addEventListener("online", atualizarConexao);
window.addEventListener("offline", atualizarConexao);

// ---------- Início ----------

data.value = hoje();
atualizarConexao();

if (!temCripto) {
    // navegador sem suporte a criptografia: esconde a opção de senha
    blocoSeguranca.hidden = true;
}

if (lerPacote() && temCripto) {
    // já existe uma senha: pede antes de mostrar qualquer coisa
    render();
    mostrarBloqueio();
} else {
    lancamentos = carregar();
    lerExtras();
    atualizarSeguranca();
    render();
}
