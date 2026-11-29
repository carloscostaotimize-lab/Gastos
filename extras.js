// Novos recursos do Controle de Gastos:
// compras parceladas, boletos, próximos vencimentos e análise por categoria.
// Usa as variáveis e funções do script.js (lancamentos, compras, boletos,
// salvar, render, hoje, formatarMoeda, formatarData).
// As parcelas NÃO são gravadas uma a uma: são calculadas a partir da compra,
// então nunca ficam duplicadas.

const CATEGORIAS = [
    "Alimentação", "Moradia", "Água", "Energia elétrica", "Internet", "Telefone",
    "Transporte", "Combustível", "Saúde", "Educação", "Lazer", "Mercado",
    "Compras", "Assinaturas", "Boleto", "Cartão de crédito", "Outros"
];

const $ = (id) => document.getElementById(id);

function el(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
}

// INICIO_DATAS
function dois(n) {
    return String(n).padStart(2, "0");
}

// Soma meses respeitando o fim do mês (31/01 + 1 mês = 28/02 ou 29/02)
function addMeses(texto, n) {
    const [a, m, d] = texto.split("-").map(Number);
    const ultimo = new Date(a, m - 1 + n + 1, 0).getDate();
    const alvo = new Date(a, m - 1 + n, Math.min(d, ultimo));
    return alvo.getFullYear() + "-" + dois(alvo.getMonth() + 1) + "-" + dois(alvo.getDate());
}

function gerarParcelas(c) {
    const base = Math.floor(c.total / c.n);
    const resto = c.total - base * c.n; // centavos que sobram vão para as primeiras parcelas
    const lista = [];
    for (let i = 0; i < c.n; i++) {
        lista.push({
            num: i + 1,
            de: c.n,
            valor: base + (i < resto ? 1 : 0),
            data: addMeses(c.primeira, i),
            compra: c
        });
    }
    return lista;
}
// FIM_DATAS

function diasAte(texto) {
    const [a, m, d] = texto.split("-").map(Number);
    const [ha, hm, hd] = hoje().split("-").map(Number);
    return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(ha, hm - 1, hd)) / 86400000);
}

function textoPrazo(dias) {
    if (dias < 0) return "Vencido há " + Math.abs(dias) + (dias === -1 ? " dia" : " dias");
    if (dias === 0) return "Vence hoje";
    if (dias === 1) return "Vence amanhã";
    return "Vence em " + dias + " dias";
}

// Usado pelo resumo (saldo): lançamentos + parcelas que já venceram
function movimentosResumo() {
    const h = hoje();
    const extras = [];
    compras.forEach(c => gerarParcelas(c).forEach(p => {
        if (p.data <= h) extras.push({ tipo: "saida", valor: p.valor });
    }));
    return lancamentos.concat(extras);
}

// ---------- Categorias nos formulários ----------

function preencherCategorias(id, incluirSalario) {
    const sel = $(id);
    sel.innerHTML = "";
    CATEGORIAS.concat(incluirSalario ? ["Salário"] : []).forEach(nome => {
        const o = document.createElement("option");
        o.textContent = nome;
        sel.appendChild(o);
    });
}

preencherCategorias("categoria", true);
preencherCategorias("p-categoria", false);
preencherCategorias("b-categoria", false);

// ---------- Próximos vencimentos ----------

function renderVencimentos() {
    const box = $("vencimentos");
    box.innerHTML = "";
    const itens = [];

    boletos.filter(b => !b.pagoEm).forEach(b => {
        const d = diasAte(b.venc);
        if (d <= 7) itens.push({ titulo: b.descricao, valor: b.valor, data: b.venc, dias: d });
    });

    compras.forEach(c => gerarParcelas(c).forEach(p => {
        const d = diasAte(p.data);
        if (d >= 0 && d <= 7) {
            itens.push({
                titulo: c.descricao + " (parcela " + p.num + "/" + p.de + ")",
                valor: p.valor, data: p.data, dias: d
            });
        }
    }));

    itens.sort((a, b) => a.dias - b.dias);

    if (itens.length === 0) {
        box.appendChild(el("p", "vazio", "Nenhum vencimento nos próximos 7 dias."));
        return;
    }

    itens.forEach(i => {
        const linha = el("div", "venc " + (i.dias < 0 ? "atrasado" : i.dias <= 3 ? "alerta" : ""));
        const info = el("div", "item-info");
        info.append(el("div", "item-desc", i.titulo),
                    el("div", "item-meta", textoPrazo(i.dias) + " · " + formatarData(i.data)));
        linha.append(info, el("div", "item-valor", formatarMoeda(i.valor)));
        box.appendChild(linha);
    });
}

// ---------- Análise de gastos ----------

function renderAnalise() {
    const mesInput = $("mes-analise");
    if (!mesInput.value) mesInput.value = hoje().slice(0, 7);
    const mes = mesInput.value;

    const totais = {};
    let soma = 0;
    const somar = (cat, v) => { totais[cat] = (totais[cat] || 0) + v; soma += v; };

    lancamentos
        .filter(l => l.tipo === "saida" && l.data.startsWith(mes))
        .forEach(l => somar(l.categoria, l.valor));

    compras.forEach(c => gerarParcelas(c).forEach(p => {
        if (p.data.startsWith(mes)) somar(c.categoria, p.valor);
    }));

    const rosca = $("rosca");
    const legenda = $("legenda");
    legenda.innerHTML = "";

    if (soma === 0) {
        rosca.style.background = "var(--surface-light)";
        $("rosca-total").textContent = formatarMoeda(0);
        legenda.appendChild(el("p", "vazio", "Sem gastos neste mês."));
        return;
    }

    const ordenadas = Object.entries(totais).sort((a, b) => b[1] - a[1]);
    let acumulado = 0;
    const fatias = [];

    ordenadas.forEach(([nome, total], i) => {
        const cor = "hsl(" + ((i * 47 + 85) % 360) + " 65% 55%)";
        const ini = (acumulado / soma) * 100;
        acumulado += total;
        const fim = (acumulado / soma) * 100;
        fatias.push(cor + " " + ini + "% " + fim + "%");

        const pct = Math.round((total / soma) * 100);
        const linha = el("div", "cat-linha");
        const topo = el("div", "cat-topo");
        const nomeEl = el("span", "leg-nome");
        const bolinha = el("i", "bolinha");
        bolinha.style.background = cor;
        nomeEl.append(bolinha, document.createTextNode(nome));
        topo.append(nomeEl, el("strong", "", formatarMoeda(total) + " · " + pct + "%"));
        const barra = el("div", "barra");
        const prenche = document.createElement("div");
        prenche.style.width = pct + "%";
        prenche.style.background = cor;
        barra.appendChild(prenche);
        linha.append(topo, barra);
        legenda.appendChild(linha);
    });

    rosca.style.background = "conic-gradient(" + fatias.join(", ") + ")";
    $("rosca-total").textContent = formatarMoeda(soma);
}

// ---------- Compras parceladas ----------

function atualizarPreview() {
    const total = Math.round(parseFloat($("p-total").value) * 100);
    const n = parseInt($("p-n").value, 10);
    $("p-preview").textContent = (total > 0 && n >= 1 && n <= 48)
        ? n + "x de " + formatarMoeda(Math.round(total / n)) + " (valor aproximado da parcela)"
        : "Informe o valor total e de 1 a 48 parcelas.";
}

$("p-total").addEventListener("input", atualizarPreview);
$("p-n").addEventListener("input", atualizarPreview);

$("form-parcelado").addEventListener("submit", (e) => {
    e.preventDefault();
    const total = Math.round(parseFloat($("p-total").value) * 100);
    const n = parseInt($("p-n").value, 10);
    const desc = $("p-desc").value.trim();
    const data = $("p-data").value;

    if (!desc || !(total > 0) || !(n >= 1 && n <= 48) || !data) return;

    compras.push({
        id: Date.now(), descricao: desc, total: total, n: n,
        primeira: data, categoria: $("p-categoria").value, pagamento: $("p-forma").value
    });

    e.target.reset();
    $("p-data").value = hoje();
    atualizarPreview();
    salvar();
    render();
});

function renderCompras() {
    const box = $("lista-compras");
    box.innerHTML = "";
    const h = hoje();

    if (compras.length === 0) {
        box.appendChild(el("p", "vazio", "Nenhuma compra parcelada."));
        return;
    }

    compras.slice().sort((a, b) => b.id - a.id).forEach(c => {
        const parcelas = gerarParcelas(c);
        const pagas = parcelas.filter(p => p.data <= h);
        const valorPago = pagas.reduce((s, p) => s + p.valor, 0);
        const proxima = parcelas.find(p => p.data > h);

        const card = el("div", "item compra");
        const info = el("div", "item-info");
        info.appendChild(el("div", "item-desc", c.descricao + " · " + formatarMoeda(c.total)));
        info.appendChild(el("div", "item-meta",
            c.categoria + " · " + c.pagamento + " · " + c.n + "x de " + formatarMoeda(parcelas[0].valor)));

        const barra = el("div", "barra");
        const prenche = document.createElement("div");
        prenche.style.width = Math.round((pagas.length / c.n) * 100) + "%";
        barra.appendChild(prenche);
        info.appendChild(barra);

        info.appendChild(el("div", "item-meta",
            "Parcela " + Math.max(pagas.length, 1) + "/" + c.n + " · faltam " + (c.n - pagas.length) +
            " · pago " + formatarMoeda(valorPago) + " · restante " + formatarMoeda(c.total - valorPago) +
            " · " + (proxima ? "próxima em " + formatarData(proxima.data) : "quitada")));

        const det = document.createElement("details");
        det.appendChild(el("summary", "", "Ver parcelas"));
        parcelas.forEach(p => {
            det.appendChild(el("div", "item-meta",
                p.num + "/" + p.de + " · " + formatarData(p.data) + " · " + formatarMoeda(p.valor) +
                " · " + (p.data <= h ? "paga" : "a pagar")));
        });
        info.appendChild(det);

        const apagar = el("button", "apagar", "✕");
        apagar.type = "button";
        apagar.setAttribute("aria-label", "Apagar compra parcelada");
        apagar.addEventListener("click", () => {
            if (!confirm("Apagar esta compra e todas as suas parcelas?")) return;
            compras = compras.filter(x => x.id !== c.id);
            salvar();
            render();
        });

        card.append(info, apagar);
        box.appendChild(card);
    });
}

// ---------- Boletos ----------

$("form-boleto").addEventListener("submit", (e) => {
    e.preventDefault();
    const valorB = Math.round(parseFloat($("b-valor").value) * 100);
    const desc = $("b-desc").value.trim();
    const venc = $("b-venc").value;

    if (!desc || !(valorB > 0) || !venc) return;

    boletos.push({
        id: Date.now(), descricao: desc, valor: valorB, categoria: $("b-categoria").value,
        venc: venc, base: venc, pagos: 0, freq: $("b-freq").value, pagoEm: null
    });

    e.target.reset();
    $("b-venc").value = hoje();
    salvar();
    render();
});

function pagarBoleto(b) {
    const h = hoje();

    // o pagamento vira UM lançamento de saída (o boleto em si não conta como gasto)
    lancamentos.push({
        id: Date.now(), descricao: "Boleto: " + b.descricao, valor: b.valor,
        tipo: "saida", categoria: b.categoria, data: h
    });

    if (b.freq === "mensal") {
        b.pagos += 1;
        b.venc = addMeses(b.base, b.pagos);
    } else {
        b.pagoEm = h;
    }

    salvar();
    render();
}

function renderBoletos() {
    const box = $("lista-boletos");
    box.innerHTML = "";

    if (boletos.length === 0) {
        box.appendChild(el("p", "vazio", "Nenhum boleto cadastrado."));
        return;
    }

    boletos.slice().sort((a, b) => a.venc.localeCompare(b.venc)).forEach(b => {
        const dias = diasAte(b.venc);
        const status = b.pagoEm ? "pago" : dias < 0 ? "vencido" : "pendente";
        const classe = status === "vencido" ? " atrasado" : (status === "pendente" && dias <= 3 ? " alerta" : "");

        const card = el("div", "item" + classe);
        const info = el("div", "item-info");
        info.appendChild(el("div", "item-desc", b.descricao));
        info.appendChild(el("div", "item-meta",
            b.categoria + " · " + (b.freq === "mensal" ? "mensal" : "único") + " · " +
            (b.pagoEm ? "pago em " + formatarData(b.pagoEm)
                      : formatarData(b.venc) + " · " + textoPrazo(dias))));

        const valorEl = el("div", "item-valor", formatarMoeda(b.valor));
        const selo = el("span", "selo " + status, status);

        card.append(info, valorEl, selo);

        if (!b.pagoEm) {
            const pagar = el("button", "sec", "Marcar como pago");
            pagar.type = "button";
            pagar.addEventListener("click", () => pagarBoleto(b));
            card.appendChild(pagar);
        }

        const apagar = el("button", "apagar", "✕");
        apagar.type = "button";
        apagar.setAttribute("aria-label", "Apagar boleto");
        apagar.addEventListener("click", () => {
            if (!confirm("Apagar este boleto?")) return;
            boletos = boletos.filter(x => x.id !== b.id);
            salvar();
            render();
        });
        card.appendChild(apagar);

        box.appendChild(card);
    });
}

// ---------- Chamado pelo render() do script.js ----------

function renderExtras() {
    renderVencimentos();
    renderAnalise();
    renderCompras();
    renderBoletos();
}

$("mes-analise").addEventListener("input", renderAnalise);
$("p-data").value = new Date().getFullYear() + "-" + dois(new Date().getMonth() + 1) + "-" + dois(new Date().getDate());
$("b-venc").value = $("p-data").value;
atualizarPreview();
