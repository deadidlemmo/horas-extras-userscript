const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const script = fs.readFileSync(path.join(__dirname, '..', 'Horas_Extras_v4_6_BETA.user.js'), 'utf8');
const meses = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const opcoes = (valores, selecionado) => valores.map(valor => `<option value="${valor}"${valor === selecionado ? ' selected' : ''}>${valor}</option>`).join('');
const campo = (id, valor = '') => `<input id="${id}" name="${id}" value="${valor}">`;

test('endereços com maiúsculas diferentes iniciam apenas as páginas do sistema', async () => {
    assert.match(script, /^\/\/ @match\s+https:\/\/servicosead\.praiagrande\.sp\.gov\.br\/\*$/m,
        'o Tampermonkey deve carregar o script antes da verificação de maiúsculas no código');
    const edge = process.env.HE_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    const navegador = await chromium.launch(fs.existsSync(edge) ? { headless: true, executablePath: edge } : { headless: true });
    const principal = '<!doctype html><html><body><form id="form1"><p>' +
        '<a id="HyperLink1" href="CadastroHoras.aspx">Cadastrar Horas Extras</a>' +
        '<a id="HyperLink3" href="ConsultaRegistro.aspx">Consulta por Registro</a>' +
        '<a id="HyperLink8" href="AlterarSenha.aspx">Alterar Senha</a></p></form></body></html>';
    const principalMinusculo = principal.replace('CadastroHoras.aspx', 'cadastrohoras.aspx')
        .replace('ConsultaRegistro.aspx', 'consultaregistro.aspx').replace('AlterarSenha.aspx', 'alterarsenha.aspx');
    const login = '<!doctype html><html><body><form id="form1" method="post" action="./" style="height:455px">' +
        '<input type="hidden" name="__VIEWSTATE" value="estado"><input type="hidden" name="__EVENTVALIDATION" value="evento">' +
        '<div style="text-align:center;height:450px"><br><span class="style1">SISTEMA DE CONTROLE DE HORAS EXTRAS</span><br>' +
        '<table class="style2" align="center"><tr><td>Registro:</td><td><input name="nome" id="nome"></td></tr>' +
        '<tr><td>Senha:</td><td><input name="senha" id="senha" type="password"></td></tr>' +
        '<tr><td></td><td><input type="submit" name="LoginButton" value="Entrar" id="LoginButton"></td></tr>' +
        '</table></div></form></body></html>';
    try {
        for (const caso of [
            { caminho: '/folha/principaldousuario.aspx', html: principalMinusculo, app: '#hel-home' },
            { caminho: '/Folha/PrincipalDoUsuario.aspx?origem=login', html: principal, app: '#hel-home' },
            { caminho: '/FOLHA/PRINCIPALDOUSUARIO.ASPX', html: principal, app: '#hel-home' },
            { caminho: '/folha/consultaregistro.aspx', html: consulta(), app: '#helq-app' },
            { caminho: '/Folha/ConsultaRegistro.aspx', html: consulta(), app: '#helq-app' },
            { caminho: '/folha/cadastrohoras.aspx', html: cadastro(), app: '#hel-app' },
            { caminho: '/Folha/CadastroHoras.aspx', html: cadastro(), app: '#hel-app' },
            { caminho: '/folha/', html: login, app: 'body.hel-login-page' },
            { caminho: '/Folha/', html: login, app: 'body.hel-login-page' },
            { caminho: '/FOLHA/DEFAULT.ASPX', html: login, app: 'body.hel-login-page' },
            { caminho: '/outro/PrincipalDoUsuario.aspx', html: principal, app: null }
        ]) {
            const contexto = await navegador.newContext({ locale: 'pt-BR' });
            const pagina = await contexto.newPage(), erros = [];
            pagina.on('pageerror', erro => erros.push(erro.message));
            await pagina.route(/^https:\/\/servicosead\.praiagrande\.sp\.gov\.br\//i, rota => {
                const caminho = new URL(rota.request().url()).pathname.toLowerCase();
                const body = caso.app === '#hel-home' && caminho.endsWith('/cadastrohoras.aspx') ? cadastro()
                    : caso.app === '#hel-home' && caminho.endsWith('/consultaregistro.aspx') ? consulta() : caso.html;
                return rota.fulfill({ status: 200, contentType: 'text/html', body });
            });
            await pagina.route('https://brasilapi.com.br/api/feriados/v1/**', rota => rota.fulfill({
                status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '[]'
            }));
            try {
                await pagina.goto('https://servicosead.praiagrande.sp.gov.br' + caso.caminho);
                await pagina.addScriptTag({ content: script });
                if (caso.app) assert.equal(await pagina.locator(caso.app).count(), 1, caso.caminho);
                else assert.equal(await pagina.locator('#hel-home, #hel-app, #helq-app, body.hel-login-page').count(), 0, caso.caminho);
                if (caso.app === '#hel-home') {
                    for (const [novo, original] of [['helHomeCadastro','HyperLink1'],['helHomeConsulta','HyperLink3'],['helHomeSenha','HyperLink8']]) {
                        assert.equal(await pagina.locator('#' + novo).getAttribute('href'),
                            await pagina.locator('#' + original).evaluate(el => el.href), 'link original mantido: ' + novo);
                    }
                    assert.equal(await pagina.locator('#hel-home .hel-creditos').count(), 1, 'rodapé na página inicial');
                }
                if (caso.app === 'body.hel-login-page') {
                    assert.equal(await pagina.locator('.hel-login-footer .hel-creditos').count(), 1, 'rodapé na página de login');
                    assert.equal(await pagina.locator('#form1').getAttribute('action'), './', 'ação oficial preservada');
                    assert.equal(await pagina.locator('#nome').getAttribute('name'), 'nome');
                    assert.equal(await pagina.locator('#senha').getAttribute('type'), 'password');
                }
                if (caso.caminho === '/folha/principaldousuario.aspx') {
                    await pagina.click('#helHomeCadastro');
                    assert.equal(new URL(pagina.url()).pathname, '/folha/cadastrohoras.aspx');
                    await pagina.addScriptTag({ content: script });
                    assert.equal(await pagina.locator('#hel-app').count(), 1, 'link de cadastro em minúsculas');
                    await pagina.goto('https://servicosead.praiagrande.sp.gov.br' + caso.caminho);
                    await pagina.addScriptTag({ content: script });
                    await pagina.click('#helHomeConsulta');
                    assert.equal(new URL(pagina.url()).pathname, '/folha/consultaregistro.aspx');
                    await pagina.addScriptTag({ content: script });
                    assert.equal(await pagina.locator('#helq-app').count(), 1, 'link de consulta em minúsculas');
                }
                if (caso.caminho === '/folha/') {
                    await pagina.fill('#nome', '123456');
                    await pagina.fill('#senha', 'senha-de-teste');
                    const [pedido] = await Promise.all([
                        pagina.waitForRequest(req => req.method() === 'POST' && new URL(req.url()).pathname === '/folha/'),
                        pagina.click('#LoginButton')
                    ]);
                    const dados = new URLSearchParams(pedido.postData());
                    assert.equal(dados.get('nome'), '123456');
                    assert.equal(dados.get('senha'), 'senha-de-teste');
                    assert.equal(dados.get('LoginButton'), 'Entrar');
                    assert.equal(dados.get('__VIEWSTATE'), 'estado');
                }
                assert.deepEqual(erros, [], caso.caminho);
            } finally { await contexto.close(); }
        }
    } finally { await navegador.close(); }
});

function cadastro(parametros = new URLSearchParams(), calculado = false, cenario = {}) {
    const carga = parametros.get('DropDownList2') || '04:00';
    return `<!doctype html><html><body><form id="form1" action="CadastroHoras.aspx">
        <input name="__VIEWSTATE" value="estado"><input name="__EVENTVALIDATION" value="evento">
        <div id="Panel1"><span class="style6">CADASTRO DE HORAS EXTRAS</span><a id="HyperLink1" href="PrincipalDoUsuario.aspx">Voltar</a>
        ${campo('txtServidor', parametros.get('txtServidor') || '')}${campo('txtReg', parametros.get('txtReg') || '123456')}
        <select id="DropDownList1" name="DropDownList1">${opcoes(meses, parametros.get('DropDownList1') || 'Novembro')}</select>
        <select id="anoPeriodo" name="anoPeriodo">${opcoes(['2026', '2027'], parametros.get('anoPeriodo') || '2026')}</select>
        <select id="DropDownList2" name="DropDownList2">${opcoes(['-', '04:00', '06:00', '08:00', '12:00'], carga)}</select>
        ${['txtData', 'txtEntrada', 'txtSaidaAl', 'txtRetornoAl', 'txtSaida'].map(id => campo(id, parametros.get(id) || '')).join('')}
        ${campo('txtHE50', calculado ? cenario.he50 ?? '00:00:00' : '')}
        ${campo('txtHE100', calculado ? cenario.he100 ?? '00:00:00' : '')}
        <input type="submit" id="Button1" name="Button1" value="Calcular Horas">
        <input type="submit" id="btIncluir" name="btIncluir" value="Incluir">
        </div></form></body></html>`;
}

function consulta(parametros = new URLSearchParams(), registro = null, cenario = {}) {
    const intervalo = valor => cenario.marcadorVazio && !valor ? '&mdash;' : valor || '';
    const he50=cenario.consultaHe50??cenario.he50??'00:00',he100=cenario.consultaHe100??cenario.he100??'00:00';
    const tabela = registro ? `<table id="GridView1"><tr><th>Registro</th><th>nome</th><th>Periodo</th><th>data</th><th>entrada</th><th>SaidaAl</th><th>RetornoAl</th><th>saida</th><th>HE50</th><th>HE100</th><th>AdNoturno</th><th>usuario</th></tr>
        <tr><td>123456</td><td>Servidor Teste</td><td>Novembro</td><td>${registro.get('txtData')}</td>
        <td>${registro.get('txtEntrada')}</td><td>${intervalo(registro.get('txtSaidaAl'))}</td>
        <td>${intervalo(registro.get('txtRetornoAl'))}</td><td>${registro.get('txtSaida')}</td>
        <td>${he50}</td><td>${he100}</td><td>00:00</td><td>Teste</td></tr></table>` : '';
    return `<!doctype html><html><body><form id="form1" action="ConsultaRegistro.aspx">
        <input name="__VIEWSTATE" value="estado"><input name="__EVENTVALIDATION" value="evento">
        ${campo('TextBox1', parametros.get('TextBox1') || '')}${campo('TextBox2')}
        <select id="DropDownList1" name="DropDownList1">${opcoes(meses, parametros.get('DropDownList1') || 'Novembro')}</select>
        <select id="anoPeriodo" name="anoPeriodo">${opcoes(['2026', '2027'], parametros.get('anoPeriodo') || '2026')}</select>
        <input type="submit" id="Button1" name="Button1" value="Consultar">
        <input id="btnLimpar" name="btnLimpar" value="Limpar"><input id="btnExcluir" name="btnExcluir" value="Excluir">
        ${tabela}<span id="L50">${registro ? cenario.total50??he50 : '00:00'}</span>
        <span id="L100">${registro ? cenario.total100??he100 : '00:00'}</span>
        </form></body></html>`;
}

async function abrirCenario(browser, cenario) {
    const contexto = await browser.newContext({ locale: 'pt-BR' });
    const pagina = await contexto.newPage();
    const erros = [], posts = [];
    let registro = cenario.preexistente ? new URLSearchParams({
        txtData: cenario.preexistenteData || cenario.data, txtEntrada: cenario.entrada, txtSaidaAl: cenario.saidaAl,
        txtRetornoAl: cenario.retorno, txtSaida: cenario.saida
    }) : null;
    pagina.on('pageerror', erro => erros.push(erro.message));
    pagina.on('dialog', dialogo => dialogo.accept());
    await pagina.route('**/folha/CadastroHoras.aspx', async rota => {
        const req = rota.request(), p = new URLSearchParams(req.postData() || '');
        if (req.method() === 'POST') posts.push(p);
        if (p.has('btIncluir')) registro = p;
        let html = cadastro(p, req.method() === 'POST' && !p.has('btIncluir'), cenario);
        if (p.has('btIncluir')) html = html.replace('</body>', "<script>alert('Dados incluídos com sucesso')</script></body>");
        await rota.fulfill({ status: 200, contentType: 'text/html', body: html });
    });
    await pagina.route('**/folha/ConsultaRegistro.aspx', async rota => {
        const p = new URLSearchParams(rota.request().postData() || '');
        await rota.fulfill({ status: 200, contentType: 'text/html', body: consulta(p, registro, cenario) });
    });
    await pagina.route('https://brasilapi.com.br/api/feriados/v1/**', rota => rota.fulfill({
        status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify([{ date: '2026-10-12', name: 'Nossa Senhora Aparecida', type: 'national' }])
    }));
    await pagina.goto('https://servicosead.praiagrande.sp.gov.br/folha/CadastroHoras.aspx');
    await pagina.addScriptTag({ content: script });
    assert.equal(await pagina.locator('#hel-app').count(), 1, 'interface iniciada');
    assert.equal(await pagina.locator('#helConsiderarFeriados').isChecked(), true, 'feriados permitidos por padrão');
    await pagina.selectOption('#helCarga', cenario.carga || '04:00');
    await pagina.selectOption('#helMesHoras', '10');
    await pagina.selectOption('#helAnoHoras', '2026');
    await pagina.fill('#txtServidor', '123456 Servidor Teste');
    await pagina.fill('#txtReg', '123456');
    await pagina.waitForFunction(() => document.querySelector('#helCalendarioTitulo')?.textContent.includes('consultado'));
    await pagina.fill('#helDias', cenario.dias || cenario.data.slice(0, 2));
    await pagina.click('#helAdicionarDias');
    if (await pagina.locator('#helLinhas tr').count()) {
        if ((cenario.carga && cenario.carga !== '04:00') || ['03', '12', '17', '18'].includes(cenario.data.slice(0, 2))) {
            assert.equal(await pagina.locator('#helLinhas tr .hel-saida-al').first().inputValue(), '', 'sem almoço presumido');
            assert.equal(await pagina.locator('#helLinhas tr .hel-retorno').first().inputValue(), '', 'sem retorno presumido');
        }
        for (const [classe, valor] of Object.entries({
            'hel-entrada': cenario.entrada, 'hel-saida-al': cenario.saidaAl,
            'hel-retorno': cenario.retorno, 'hel-saida': cenario.saida
        })) await pagina.locator('#helLinhas tr .' + classe).first().fill(valor);
    }
    return { contexto, pagina, posts, erros, registro: () => registro };
}

const cenarios = [
    { nome: 'dia útil com quatro horários conserva adaptação 04:00', data: '01/10/2026', entrada: '07:00', saidaAl: '11:00', retorno: '13:00', saida: '17:00', he50: '04:00', tecnico: ['09:00', '13:00', '13:00', '17:00'] },
    { nome: 'dia útil com duas marcações usa HE do servidor', data: '05/10/2026', entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00', he50: '05:00', tecnico: ['08:00', '', '', '17:00'], marcadorVazio: true },
    { nome: 'sábado com quatro marcações e HE 100%', data: '03/10/2026', entrada: '07:00', saidaAl: '11:00', retorno: '12:00', saida: '16:00', he100: '08:00', tecnico: ['07:00', '11:00', '12:00', '16:00'] },
    { nome: 'sábado com duas marcações', data: '17/10/2026', entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00', he50: '09:00', tecnico: ['08:00', '', '', '17:00'] },
    { nome: 'domingo com duas marcações e HE 100%', data: '18/10/2026', entrada: '08:00', saidaAl: '', retorno: '', saida: '13:00', he100: '05:00', tecnico: ['08:00', '', '', '13:00'] },
    { nome: 'feriado com quatro marcações', data: '12/10/2026', entrada: '07:00', saidaAl: '11:00', retorno: '12:00', saida: '16:00', he50: '08:00', tecnico: ['07:00', '11:00', '12:00', '16:00'] },
    { nome: 'feriado com duas marcações e carga 12:00', data: '12/10/2026', carga: '12:00', entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00', he50: '09:00', tecnico: ['08:00', '', '', '17:00'] },
    { nome: 'carga 08:00 com intervalo mantém cálculo oficial', data: '01/10/2026', carga: '08:00', entrada: '07:06', saidaAl: '12:00', retorno: '13:00', saida: '18:57', he50: '02:51', tecnico: ['07:06', '12:00', '13:00', '18:57'] },
    { nome: 'carga 12:00 atravessa meia-noite sem almoço', data: '30/10/2026', carga: '12:00', entrada: '18:30', saidaAl: '', retorno: '', saida: '06:30', he50: '12:00', tecnico: ['18:30', '', '', '06:30'] },
    { nome: 'HE 100% vazia na consulta confirma inclusão', data: '05/10/2026', carga: '08:00', entrada: '08:00', saidaAl: '', retorno: '', saida: '13:00', he50: '05:00:00', he100: '', tecnico: ['08:00', '', '', '13:00'] },
    { nome: 'HE decimal na consulta confirma inclusão', data: '05/10/2026', carga: '08:00', entrada: '08:00', saidaAl: '', retorno: '', saida: '13:30', he50: '05:30:00', consultaHe50: '5,5', consultaHe100: '—', total50: '5.5', total100: '', tecnico: ['08:00', '', '', '13:30'] }
];

test('cadastro e consulta: padrões de diferentes secretarias', async t => {
    const edge = process.env.HE_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    const navegador = await chromium.launch(fs.existsSync(edge) ? { headless: true, executablePath: edge } : { headless: true });
    try {
        for (const cenario of cenarios) await t.test(cenario.nome, async () => {
            const ambiente = await abrirCenario(navegador, cenario);
            const { contexto, pagina, posts, erros } = ambiente;
            try {
                await pagina.click('#helCalcular');
                await pagina.waitForFunction(() => document.querySelector('#helLinhas tr')?.dataset.preview === '1');
                const total = (cenario.he50 || '00:00').split(':').map(Number)[0] * 60 + Number((cenario.he50 || '00:00').split(':')[1]) +
                    (cenario.he100 || '00:00').split(':').map(Number)[0] * 60 + Number((cenario.he100 || '00:00').split(':')[1]);
                const totalTexto = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
                assert.equal(await pagina.locator('#helLinhas tr .hel-total').textContent(), totalTexto);
                assert.equal(posts.length, 1, 'um POST de cálculo');
                const esperado = cenario.tecnico;
                ['txtEntrada', 'txtSaidaAl', 'txtRetornoAl', 'txtSaida'].forEach((chave, i) => assert.equal(posts[0].get(chave), esperado[i], chave));
                assert.equal(posts[0].get('DropDownList2'), cenario.carga || '04:00');
                if (!cenario.saidaAl) assert.match(await pagina.locator('#helLinhas tr .hel-status').textContent(), /confira regra da unidade/i);
                await pagina.click('#helEnviar');
                await pagina.waitForSelector('#helModalConfirmar:visible');
                assert.equal(await pagina.locator('#helModalCarga').textContent(), cenario.carga || '04:00');
                if (!cenario.saidaAl) assert.match(await pagina.locator('#helModalOutrosAvisos').textContent(), /Sem marcações de almoço/);
                for (const id of ['helConfirmExcecao', 'helConfirmFuturas', 'helConfirmCompat']) {
                    if (await pagina.locator('#' + id).isVisible()) await pagina.check('#' + id);
                }
                await pagina.click('#helModalConfirmar');
                await pagina.waitForFunction(() => document.querySelector('#helLinhas tr')?.dataset.conferenciaConsulta === 'conferido');
                assert.equal(posts.length, 3, 'cálculo, recálculo e inclusão');
                assert.equal(posts[2].get('btIncluir'), 'Incluir');
                assert.equal(posts[2].get('DropDownList2'), cenario.carga || '04:00');
                ['txtEntrada', 'txtSaidaAl', 'txtRetornoAl', 'txtSaida'].forEach((chave, i) => assert.equal(posts[2].get(chave), esperado[i], chave));
                assert.deepEqual(erros, [], 'sem erro JavaScript');
            } finally { await contexto.close(); }
        });

        for (const cenario of [
            { nome: 'almoço incompleto', data: '05/10/2026', entrada: '08:00', saidaAl: '12:00', retorno: '', saida: '17:00' },
            { nome: 'sequência inconsistente', data: '05/10/2026', carga: '12:00', entrada: '08:00', saidaAl: '12:00', retorno: '11:00', saida: '17:00' }
        ]) await t.test(cenario.nome + ' bloqueia cálculo', async () => {
            const { contexto, pagina, posts, erros } = await abrirCenario(navegador, cenario);
            try {
                await pagina.click('#helCalcular');
                assert.equal(posts.length, 0, 'nenhum POST de cálculo inválido');
                assert.notEqual(await pagina.locator('#helLinhas tr').getAttribute('data-preview'), '1');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('data duplicada no lote não cria outra linha', async () => {
            const { contexto, pagina, erros } = await abrirCenario(navegador, {
                data: '05/10/2026', dias: '05,05', entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00'
            });
            try {
                assert.equal(await pagina.locator('#helLinhas tr').count(), 1);
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('data já existente na consulta não é reenviada', async () => {
            const { contexto, pagina, posts, erros } = await abrirCenario(navegador, {
                data: '05/10/2026', entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00',
                he50: '05:00', preexistente: true
            });
            try {
                await pagina.click('#helCalcular');
                assert.equal(posts.length, 0, 'nenhum POST de cálculo ou inclusão');
                assert.notEqual(await pagina.locator('#helLinhas tr').getAttribute('data-preview'), '1');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('atalho da primeira quinzena inclui fins de semana e feriado', async () => {
            const { contexto, pagina, erros } = await abrirCenario(navegador, {
                data: '01/10/2026', entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00'
            });
            try {
                await pagina.click('#helPrimeiraQuinzena');
                await pagina.waitForFunction(() => document.querySelectorAll('#helLinhas tr').length === 15);
                const datas = await pagina.locator('#helLinhas .hel-data').evaluateAll(entradas => entradas.map(entrada => entrada.value));
                assert.ok(datas.includes('03/10/2026'), 'sábado');
                assert.ok(datas.includes('04/10/2026'), 'domingo');
                assert.ok(datas.includes('12/10/2026'), 'feriado');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        for (const carga of ['06:00', '08:00', '12:00']) await t.test(`preenchimento rápido com almoço configurado na carga ${carga}`, async () => {
            const { contexto, pagina, erros } = await abrirCenario(navegador, {
                data: '01/10/2026', carga, entrada: '06:00', saidaAl: '12:00', retorno: '13:00', saida: '19:00'
            });
            try {
                await pagina.fill('#helPadEntrada', '06:00');
                await pagina.fill('#helPadSaidaAl', '12:00');
                await pagina.fill('#helPadRetorno', '13:00');
                await pagina.fill('#helPadSaida', '19:00');
                await pagina.fill('#helDias', '09,03,12');
                await pagina.click('#helAdicionarDias');
                const horarios = await pagina.locator('#helLinhas tr').evaluateAll(linhas => linhas.map(linha => ({
                    data: linha.querySelector('.hel-data').value,
                    entrada: linha.querySelector('.hel-entrada').value,
                    saidaAl: linha.querySelector('.hel-saida-al').value,
                    retorno: linha.querySelector('.hel-retorno').value,
                    saida: linha.querySelector('.hel-saida').value
                })));
                const porData = Object.fromEntries(horarios.map(item => [item.data, item]));
                assert.deepEqual(porData['09/10/2026'], { data: '09/10/2026', entrada: '06:00', saidaAl: '12:00', retorno: '13:00', saida: '19:00' });
                assert.equal(porData['03/10/2026'].saidaAl, '', 'sábado continua sem almoço presumido');
                assert.equal(porData['03/10/2026'].retorno, '');
                assert.equal(porData['12/10/2026'].saidaAl, '', 'feriado continua sem almoço presumido');
                assert.equal(porData['12/10/2026'].retorno, '');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('atalho da quinzena usa o almoço configurado para dias úteis de 08:00', async () => {
            const { contexto, pagina, erros } = await abrirCenario(navegador, {
                data: '01/10/2026', carga: '08:00', entrada: '06:00', saidaAl: '', retorno: '', saida: '19:00'
            });
            try {
                await pagina.fill('#helPadSaidaAl', '12:00');
                await pagina.fill('#helPadRetorno', '13:00');
                await pagina.click('#helPrimeiraQuinzena');
                await pagina.waitForFunction(() => document.querySelectorAll('#helLinhas tr').length === 15);
                const horarios = await pagina.locator('#helLinhas tr').evaluateAll(linhas => Object.fromEntries(linhas.map(linha => [
                    linha.querySelector('.hel-data').value,
                    [linha.querySelector('.hel-saida-al').value, linha.querySelector('.hel-retorno').value]
                ])));
                assert.deepEqual(horarios['09/10/2026'], ['12:00', '13:00']);
                assert.deepEqual(horarios['03/10/2026'], ['', '']);
                assert.deepEqual(horarios['12/10/2026'], ['', '']);
                assert.deepEqual(horarios['01/10/2026'], ['', ''], 'linha existente não é modificada pelo atalho');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('carga 04:00 conserva o almoço padrão do preenchimento rápido', async () => {
            const { contexto, pagina, erros } = await abrirCenario(navegador, {
                data: '01/10/2026', entrada: '07:00', saidaAl: '11:00', retorno: '11:00', saida: '15:00'
            });
            try {
                await pagina.fill('#helDias', '09');
                await pagina.click('#helAdicionarDias');
                const linha = pagina.locator('#helLinhas tr').filter({ has: pagina.locator('.hel-data[value="09/10/2026"]') });
                assert.equal(await linha.locator('.hel-saida-al').inputValue(), '11:00');
                assert.equal(await linha.locator('.hel-retorno').inputValue(), '11:00');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('desmarcar feriados preserva bloqueio explícito', async () => {
            const { contexto, pagina, posts, erros } = await abrirCenario(navegador, {
                data: '12/10/2026', entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00', he50: '09:00'
            });
            try {
                await pagina.uncheck('#helConsiderarFeriados');
                await pagina.click('#helCalcular');
                assert.equal(posts.length, 0, 'nenhum POST para feriado bloqueado por escolha');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('regra tradicional 04:00 ainda rejeita HE divergente', async () => {
            const { contexto, pagina, posts, erros } = await abrirCenario(navegador, {
                data: '01/10/2026', entrada: '07:00', saidaAl: '11:00', retorno: '13:00', saida: '17:00', he50: '05:00'
            });
            try {
                await pagina.click('#helCalcular');
                await pagina.waitForFunction(() => document.querySelector('#helLinhas tr .hel-status')?.textContent.includes('esperado 04:00'));
                assert.equal(posts.length, 1, 'apenas cálculo, sem inclusão');
                assert.notEqual(await pagina.locator('#helLinhas tr').getAttribute('data-preview'), '1');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        await t.test('HE 50% vazia na consulta equivale a zero quando HE 100% é válida', async () => {
            const { contexto, pagina, posts, erros } = await abrirCenario(navegador, {
                data: '05/10/2026', preexistenteData: '01/10/2026', carga: '08:00',
                entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00',
                he50: '', he100: '05:00:00', total50: '', total100: '05:00:00', preexistente: true
            });
            try {
                await pagina.click('#helCalcular');
                await pagina.waitForFunction(() => document.querySelector('#helLinhas tr')?.dataset.preview === '1');
                assert.equal(await pagina.locator('#helLinhas tr .hel-total').textContent(), '05:00');
                assert.equal(posts.length, 1, 'consulta permitiu o cálculo do dia novo');
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });

        for(const cenario of [
            { nome: 'duas colunas de HE vazias', he50: '', he100: '', total50: '', total100: '' },
            { nome: 'HE com formato ilegível', he50: 'cinco horas', he100: '', total50: '05:00', total100: '' },
            { nome: 'total divergente da tabela', he50: '05:00:00', he100: '', total50: '04:00', total100: '', detalhe: 'HE 50%: linhas 05:00:00, total 04:00:00' },
            { nome: 'total decimal divergente por segundos', he50: '05:00:00', he100: '', total50: '4,99', total100: '', detalhe: 'HE 50%: linhas 05:00:00, total 04:59:24' }
        ]) await t.test(cenario.nome + ' mantém o envio bloqueado', async () => {
            const { contexto, pagina, posts, erros } = await abrirCenario(navegador, {
                ...cenario, data: '05/10/2026', preexistenteData: '01/10/2026', carga: '08:00',
                entrada: '08:00', saidaAl: '', retorno: '', saida: '17:00', preexistente: true
            });
            try {
                await pagina.click('#helCalcular');
                if(cenario.detalhe)await pagina.waitForFunction(() => document.querySelector('#helMensagem')?.textContent.includes('Os totais divergem da tabela'));
                assert.equal(posts.length, 0, 'consulta ambígua não autoriza cálculo ou envio');
                assert.notEqual(await pagina.locator('#helLinhas tr').getAttribute('data-preview'), '1');
                if(cenario.detalhe)assert.ok((await pagina.locator('#helMensagem').textContent()).includes(cenario.detalhe), await pagina.locator('#helMensagem').textContent());
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });
    } finally { await navegador.close(); }
});

test('tela de consulta distingue duas marcações válidas de registros inválidos', async t => {
    const edge = process.env.HE_BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    const navegador = await chromium.launch(fs.existsSync(edge) ? { headless: true, executablePath: edge } : { headless: true });
    try {
        const parametros = new URLSearchParams({ TextBox1: '123456', DropDownList1: 'Novembro', anoPeriodo: '2026' });
        for (const caso of [
            { nome: 'sábado sem almoço', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', valido: true },
            { nome: 'HE 100% vazia', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', he100: '', total100: '', valido: true },
            { nome: 'HE 50% vazia', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', he50: '', he100: '12:00:00', total50: '', valido: true },
            { nome: 'HE decimal', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', he50: '12,0', total50: '12.0', valido: true },
            { nome: 'HE inteira', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', he50: '12', total50: '12', valido: true },
            { nome: 'ambas HE vazias', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', he50: '', he100: '', valido: false },
            { nome: 'HE ilegível', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', he50: '12h', total50: '12', valido: false },
            { nome: 'total divergente mantém registros oficiais visíveis', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', he50: '12:00', total50: '11:59', valido: false, detalhe: 'HE 50%: linhas 12:00:00, total 11:59:00' },
            { nome: 'horário de almoço parcial', data: '03/10/2026', entrada: '07:00', saidaAl: '12:00', retorno: '', saida: '19:00', valido: false },
            { nome: 'linha duplicada', data: '03/10/2026', entrada: '07:00', saidaAl: '', retorno: '', saida: '19:00', valido: false, duplicado: true }
        ]) await t.test(caso.nome, async () => {
            const contexto = await navegador.newContext({ locale: 'pt-BR' });
            const pagina = await contexto.newPage(), erros = [];
            pagina.on('pageerror', erro => erros.push(erro.message));
            const registro = new URLSearchParams({ txtData: caso.data, txtEntrada: caso.entrada,
                txtSaidaAl: caso.saidaAl, txtRetornoAl: caso.retorno, txtSaida: caso.saida });
            let html = consulta(parametros, registro, { he50: caso.he50??'12:00', he100: caso.he100??'00:00',
                total50: caso.total50, total100: caso.total100, marcadorVazio: true });
            if (caso.duplicado) {
                const linha = html.match(/<tr><td>123456<\/td>.*?<\/tr>/s)[0];
                html = html.replace('</table>', linha + '</table>');
            }
            await pagina.route('**/folha/ConsultaRegistro.aspx', rota => rota.fulfill({ status: 200, contentType: 'text/html', body: html }));
            try {
                await pagina.goto('https://servicosead.praiagrande.sp.gov.br/folha/ConsultaRegistro.aspx');
                await pagina.addScriptTag({ content: script });
                assert.equal(await pagina.locator('#helq-app').count(), 1);
                if (caso.valido) {
                    assert.equal(await pagina.locator('#helqContagem').textContent(), '1', (await pagina.locator('#helqStatus').textContent()) + ' ' + JSON.stringify(await pagina.locator('#GridView1 tr').last().locator('td').allTextContents()));
                    assert.equal(await pagina.locator('#helqTotal50').textContent(), caso.he50===''?'00:00':'12:00');
                    assert.equal(await pagina.locator('#helqCopiarResumo').isDisabled(), false);
                    assert.equal(await pagina.locator('#helqOriginalLeitura').isVisible(), false);
                } else {
                    assert.equal(await pagina.locator('#helqContagem').textContent(), '—');
                    assert.equal(await pagina.locator('#helqCopiarResumo').isDisabled(), true);
                    assert.equal(await pagina.locator('#helqExcluirSelecionados').isDisabled(), true);
                    assert.equal(await pagina.locator('#helqOriginalLeitura').isVisible(), true);
                    assert.ok(await pagina.locator('#helqOriginalTabela tr').count() >= 2, 'tabela original preservada para leitura');
                    assert.equal(await pagina.locator('#helqOriginalTabela a, #helqOriginalTabela button, #helqOriginalTabela input').count(), 0, 'sem ações na cópia de leitura');
                    if(caso.detalhe){
                        assert.ok((await pagina.locator('#helqStatus').textContent()).includes(caso.detalhe));
                        await pagina.selectOption('#DropDownList1','Dezembro');
                        assert.equal(await pagina.locator('#helqOriginalLeitura').isVisible(), false, 'a cópia antiga some quando o filtro muda');
                    }
                }
                assert.deepEqual(erros, []);
            } finally { await contexto.close(); }
        });
    } finally { await navegador.close(); }
});
