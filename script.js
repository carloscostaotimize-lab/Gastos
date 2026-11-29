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
let lancamentos = carregar();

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

// ---------- Armazenamento no navegador ----------

function carregar() {
    try {
        return JSON.parse(localStorage.getItem("lancamentos")) || [];
    } catch {
        return [];
    }
}

function salvar() {
    try {
        localStorage.setItem("lancamentos", JSON.stringify(lancamentos));
    } catch {
        // se o navegador bloquear, continua funcionando até recarregar
    }
}

// ---------- Resumo e categorias ----------

function renderResumo() {
    let entradas = 0;
    let saidas = 0;

    lancamentos.forEach(l => {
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
        salvar();
        render();
    }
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
render();
