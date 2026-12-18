/* ==========================================================================
   Open Health — dados do caso de apresentação
   Caso: Marina (paciente) e Dra. Helena Prado (endocrinologista).
   Nada aqui é enviado para fora do navegador.
   ========================================================================== */
window.OH_DATA = {
  hoje: { curto: 'QUINTA, 18 DE DEZEMBRO' },

  paciente: {
    nome: 'Marina Duarte',
    primeiroNome: 'Marina',
    iniciais: 'MD',
    idade: '38 anos',
    nascimento: '14/05/1988',
    email: 'marina.duarte@email.com',
    telefone: '(11) 90000-1234',
    endereco: 'Rua dos Ipês, 45 · São Paulo, SP',
    peso: '68 kg',
    altura: '1,65 m',
    sangue: 'O+',
    contato: { nome: 'João Duarte', relacao: 'irmão', telefone: '(11) 90000-0000' }
  },

  medica: {
    nome: 'Dra. Helena Prado',
    primeiroNome: 'Dra. Helena',
    iniciais: 'HP',
    especialidade: 'Endocrinologia',
    registro: 'CRM 000000-SP',
    clinica: 'Clínica Aurora',
    endereco: 'Rua das Acácias, 120 · São Paulo'
  },

  /* Token e QR do vínculo (fixos) */
  token: 'OH-7K2-94Q',
  qrConsulta: '1110101110110110101001011111010000101101110110011010011010111011',
  qrCarteira: '111011101001100110011101100101110111',

  /* Painel: aba Consultas / Exames */
  painelConsultas: [
    { data: '12/11', esp: 'Endocrinologia', prof: 'Dra. Helena Prado · Clínica Aurora' },
    { data: '28/10', esp: 'Nutrição', prof: 'Lucas Andrade · Espaço Vital' },
    { data: '15/08', esp: 'Clínica geral', prof: 'Dr. Rafael Moura · Centro Médico Lago' }
  ],
  painelExames: [
    { data: '12/11', nome: 'TSH', valor: '2,8 mUI/L' },
    { data: '12/11', nome: 'T4 livre', valor: '1,2 ng/dL' },
    { data: '03/09', nome: 'Hemograma', valor: 'laudo' },
    { data: '20/08', nome: 'Ultrassom de tireoide', valor: 'laudo' }
  ],

  /* Histórico */
  historicoConsultas: [
    { dia: '18', mes: 'DEZ', esp: 'Endocrinologia · retorno', prof: 'Dra. Helena Prado · Clínica Aurora', extra: 'Hoje', atual: true },
    { dia: '11', mes: 'DEZ', esp: 'Psicologia', prof: 'Dra. Renata Alves · psicóloga, CRP', extra: 'Quinzenal', privado: true },
    { dia: '27', mes: 'NOV', esp: 'Psicologia', prof: 'Dra. Renata Alves · psicóloga, CRP', extra: 'Quinzenal', privado: true },
    { dia: '13', mes: 'NOV', esp: 'Psicologia', prof: 'Dra. Renata Alves · psicóloga, CRP', extra: 'Quinzenal', privado: true },
    { dia: '12', mes: 'NOV', esp: 'Endocrinologia', prof: 'Dra. Helena Prado · Clínica Aurora', extra: '2 pedidos de exame' },
    { dia: '30', mes: 'OUT', esp: 'Psicologia', prof: 'Dra. Renata Alves · psicóloga, CRP', extra: 'Primeira sessão', privado: true },
    { dia: '28', mes: 'OUT', esp: 'Nutrição', prof: 'Lucas Andrade · Espaço Vital', extra: '' },
    { dia: '10', mes: 'JUN', esp: 'Endocrinologia', prof: 'Dra. Helena Prado · Clínica Aurora', extra: '1 receita' },
    { dia: '15', mes: 'MAR', esp: 'Clínica geral', prof: 'Dr. Rafael Moura · Centro Médico Lago', extra: 'Encaminhamento para endocrinologia' },
    { dia: '02', mes: 'FEV', esp: 'Fisioterapia', prof: 'Bianca Reis · Movimento Fisio', extra: '' }
  ],
  historicoExames: [
    { data: '12/11', nome: 'TSH e T4 livre', lab: 'Laboratório Horizonte', tipo: 'LAB' },
    { data: '22/09', nome: 'TSH', lab: 'Laboratório Horizonte', tipo: 'LAB' },
    { data: '03/09', nome: 'Hemograma', lab: 'Laboratório Horizonte', tipo: 'LAB' },
    { data: '20/08', nome: 'Ultrassom de tireoide', lab: 'Centro Médico Lago', tipo: 'IMAGEM' },
    { data: '06/06', nome: 'TSH', lab: 'Laboratório Horizonte', tipo: 'LAB' }
  ],

  /* Saúde mental: privada por padrão (R1.8). Só entra num compartilhamento
     se a paciente incluir; nunca aparece na carteira de emergência. */
  saudeMental: { profissional: 'Dra. Renata Alves', tipo: 'Psicóloga · CRP', frequencia: 'Quinzenal', desde: '30/10' },

  /* Detalhe do exame: TSH (4 medições) */
  tsh: [
    { mes: 'MAR', longo: 'MARÇO/2026', v: '6,8', x: 30, y: 50, arq: '2026-03' },
    { mes: 'JUN', longo: 'JUNHO/2026', v: '4,9', x: 130, y: 97, arq: '2026-06' },
    { mes: 'SET', longo: 'SETEMBRO/2026', v: '3,6', x: 230, y: 130, arq: '2026-09' },
    { mes: 'NOV', longo: 'NOVEMBRO/2026', v: '2,8', x: 316, y: 150, arq: '2026-11' }
  ],

  /* Revisão: o que a leitura da receita sugere */
  camposLidos: [
    { label: 'Especialidade', valor: 'Endocrinologia' },
    { label: 'Tipo de profissional', valor: 'Médica' },
    { label: 'Profissional', valor: 'Dra. Helena Prado' },
    { label: 'Registro', valor: 'CRM 000000-SP' },
    { label: 'Clínica', valor: 'Clínica Aurora' },
    { label: 'Endereço', valor: 'Rua das Acácias, 120 · São Paulo' }
  ],
  itensLidos: [
    { k: 'par', tipo: 'PARECER MÉDICO', nome: 'Paciente com ganho de peso repentino, queda de cabelo e fadiga intensa.', destino: 'Fica registrado no detalhe da consulta' },
    { k: 'ex', tipo: 'PEDIDO DE EXAME', nome: 'TSH e T4 livre', destino: 'Vai para Exames · coleta em ~8 semanas' },
    { k: 'enc', tipo: 'ENCAMINHAMENTO', nome: 'Nutrição', destino: 'Cria uma nova consulta para agendar' },
    { k: 'med', tipo: 'MEDICAÇÃO', nome: 'Levotiroxina 75 mcg · manter', destino: 'Atualiza seu tratamento atual' }
  ],

  /* Acompanhante: perguntas sugeridas */
  perguntas: [
    { base: 'POR CAUSA DO PARECER', texto: 'O ganho de peso, a queda de cabelo e a fadiga podem ter a ver com a tireoide, ou vale investigar outra coisa?' },
    { base: 'POR CAUSA DOS SEUS 4 RESULTADOS', texto: 'Meu TSH caiu de 6,8 para 2,8. Em que faixa a senhora quer que ele fique para mim?' },
    { base: 'POR CAUSA DA RECEITA', texto: 'Posso tomar a levotiroxina junto com café ou outros remédios?' },
    { base: 'PARA O PRÓXIMO PASSO', texto: 'Quando repito o exame, e o que devo observar até lá?' }
  ],
  perguntaDose: 'Com o cansaço que ainda sinto, faz sentido ajustar a dose?',

  /* Anotação que a médica escreve no roteiro */
  anotacaoPadrao: 'Manter a dose atual. Repetir TSH e T4 livre em 8 semanas. Agendar a nutrição antes do próximo retorno.',

  /* Carteira de emergência */
  carteira: [
    { k: 'al', label: 'Alergias', valor: 'Dipirona, camarão', origem: 'DECLARADO POR VOCÊ · ATUALIZADO 02/2026' },
    { k: 'med', label: 'Medicamento contínuo', valor: 'Levotiroxina 75 mcg', origem: 'RECEITA 18/12 · DRA. HELENA PRADO' },
    { k: 'cond', label: 'Condição', valor: 'Hipotireoidismo', origem: 'CONSULTA 15/03 · CLÍNICA GERAL' },
    { k: 'sang', label: 'Tipo sanguíneo', valor: 'O+', origem: 'DECLARADO POR VOCÊ' },
    { k: 'cont', label: 'Contato de emergência', valor: 'João Duarte · (11) 90000-0000', origem: 'DECLARADO POR VOCÊ' },
    { k: 'end', label: 'Endereço', valor: 'Rua dos Ipês, 45 · São Paulo', origem: 'CADASTRO' }
  ],

  /* ------------------------------------------------------------------------
     Dependente: Theo, filho da Marina (R1.7)
     ------------------------------------------------------------------------ */
  theo: {
    nome: 'Theo',
    iniciais: 'T',
    idade: '2 anos',
    nascimento: '18/12/2024',
    acompanhamento: 'Puericultura mensal',
    pediatra: 'Dra. Paula Nogueira',
    pediatraTipo: 'pediatra',
    clinica: 'Consultório Ciranda',
    ultima: { data: '15/12', desc: 'Puericultura · 24 meses' },
    proxima: { dia: '15', mes: 'JAN', hora: '9H30', desc: 'Puericultura · 25 meses' },
    consultas: [
      { data: '15/12', esp: 'Puericultura · 24 meses', prof: 'Dra. Paula Nogueira · pediatra' },
      { data: '14/11', esp: 'Puericultura · 23 meses', prof: 'Dra. Paula Nogueira · pediatra' },
      { data: '15/10', esp: 'Puericultura · 22 meses', prof: 'Dra. Paula Nogueira · pediatra' }
    ],
    /* Caderneta: aplicadas recentes e a próxima */
    vacinas: [
      { nome: 'Influenza', dose: 'Dose anual', quando: 'mai/2026', aplicada: true },
      { nome: 'DTP', dose: '1º reforço · 15 meses', quando: 'mar/2026', aplicada: true },
      { nome: 'Hepatite A', dose: 'Dose única · 15 meses', quando: 'mar/2026', aplicada: true },
      { nome: 'Tetra viral', dose: 'Dose única · 15 meses', quando: 'mar/2026', aplicada: true },
      { nome: 'Tríplice viral', dose: '1ª dose · 12 meses', quando: 'dez/2025', aplicada: true },
      { nome: 'Influenza', dose: 'Dose anual · campanha 2027', quando: 'abr/2027', aplicada: false }
    ],
    /* Medidas mensais da puericultura, do nascimento (mês 0) aos 24 meses */
    peso: [3.2, 4.3, 5.4, 6.2, 6.8, 7.3, 7.7, 8.1, 8.4, 8.6, 8.2, 8.3, 8.9, 9.5, 9.9, 10.2, 10.4, 10.6, 10.8, 11.0, 11.2, 11.4, 11.6, 11.8, 12.0],
    comprimento: [49.5, 54.2, 57.8, 60.8, 63.2, 65.2, 66.9, 68.5, 69.8, 71.1, 72.1, 73.1, 74.5, 75.9, 77.2, 78.3, 79.4, 80.4, 81.4, 82.3, 83.3, 84.2, 85.1, 86.1, 87.0],
    eventos: [
      { de: 10, ate: 11, curto: 'Bronquiolite', texto: '10–11m: bronquiolite, caiu para perto do P15' },
      { de: 15, ate: 15, curto: 'Recuperação', texto: '15m: recuperação' }
    ]
  },

  /* Padrão de Crescimento Infantil da OMS · meninos, 0 a 24 meses */
  oms: {
    peso: {   // kg
      P3:  [2.5, 3.4, 4.4, 5.1, 5.6, 6.1, 6.4, 6.7, 7.0, 7.2, 7.5, 7.7, 7.8, 8.0, 8.2, 8.4, 8.5, 8.7, 8.9, 9.0, 9.2, 9.3, 9.5, 9.7, 9.8],
      P15: [2.9, 3.9, 4.9, 5.6, 6.2, 6.7, 7.1, 7.4, 7.7, 7.9, 8.2, 8.4, 8.6, 8.8, 9.0, 9.2, 9.4, 9.6, 9.7, 9.9, 10.1, 10.3, 10.5, 10.6, 10.8],
      P50: [3.3, 4.5, 5.6, 6.4, 7.0, 7.5, 7.9, 8.3, 8.6, 8.9, 9.2, 9.4, 9.6, 9.9, 10.1, 10.3, 10.5, 10.7, 10.9, 11.1, 11.3, 11.5, 11.8, 12.0, 12.2],
      P85: [3.9, 5.1, 6.3, 7.2, 7.9, 8.4, 8.9, 9.3, 9.6, 10.0, 10.3, 10.5, 10.8, 11.1, 11.3, 11.6, 11.8, 12.0, 12.3, 12.5, 12.7, 13.0, 13.2, 13.4, 13.7],
      P97: [4.3, 5.7, 7.0, 7.9, 8.6, 9.2, 9.7, 10.2, 10.5, 10.9, 11.2, 11.5, 11.8, 12.1, 12.4, 12.7, 12.9, 13.2, 13.5, 13.7, 14.0, 14.3, 14.5, 14.8, 15.1]
    },
    comprimento: (function () {   // cm
      // Valores da OMS para os meses 0–16 e para o mês 24.
      // Os meses 17 a 23 são interpolados linearmente entre o mês 16 e o mês 24.
      var base = {
        P3:  [[46.3, 51.1, 54.7, 57.6, 60.0, 61.9, 63.6, 65.1, 66.5, 67.7, 69.0, 70.2, 71.3, 72.4, 73.4, 74.4, 75.4], 82.1],
        P15: [[47.9, 52.7, 56.4, 59.3, 61.7, 63.7, 65.4, 66.9, 68.3, 69.6, 70.9, 72.1, 73.3, 74.4, 75.5, 76.5, 77.5], 84.6],
        P50: [[49.9, 54.7, 58.4, 61.4, 63.9, 65.9, 67.6, 69.2, 70.6, 72.0, 73.3, 74.5, 75.7, 76.9, 78.0, 79.1, 80.2], 87.8],
        P85: [[51.8, 56.7, 60.5, 63.5, 66.0, 68.1, 69.8, 71.4, 72.9, 74.3, 75.6, 77.0, 78.2, 79.4, 80.6, 81.8, 82.9], 91.0],
        P97: [[53.4, 58.4, 62.2, 65.3, 67.8, 69.9, 71.6, 73.2, 74.7, 76.2, 77.6, 78.9, 80.2, 81.5, 82.7, 83.9, 85.1], 93.6]
      };
      var out = {};
      Object.keys(base).forEach(function (k) {
        var a = base[k][0].slice(), v16 = a[16], v24 = base[k][1];
        for (var m = 17; m <= 23; m++) a.push(Math.round((v16 + (v24 - v16) * (m - 16) / 8) * 100) / 100);
        a.push(v24);
        out[k] = a;
      });
      return out;
    })()
  },

  /* Profissional: agenda do dia */
  agendaHoje: [
    { hora: '08h30', nome: 'Paulo Siqueira', motivo: 'Primeira consulta', tipo: 'PARTICULAR' },
    { hora: '10h00', nome: 'Ana Ribeiro', motivo: 'Retorno · resultados', tipo: 'CONVÊNIO' },
    { hora: '14h00', nome: 'Teleconsulta · Carlos Mendes', motivo: 'Acompanhamento', tipo: 'REMOTO' },
    { hora: '16h00', nome: 'Marina Duarte', motivo: 'Retorno · hipotireoidismo', tipo: 'CONVÊNIO', marina: true },
    { hora: '17h30', nome: 'Júlia Campos', motivo: 'Primeira consulta', tipo: 'PARTICULAR' }
  ],
  proximosDias: [
    { dia: 'SEX 19', n: '4', sub: 'consultas · 1 remota' },
    { dia: 'SEG 22', n: '6', sub: 'consultas · Hospital Serra' },
    { dia: 'TER 23', n: '4', sub: 'consultas · Clínica Aurora' }
  ],
  examesAndamento: [
    { nome: 'Marina Duarte', exame: 'TSH e T4 livre', status: 'Aguardando coleta · pedido 18/12', cor: '#8F5C00', marina: true },
    { nome: 'Ana Ribeiro', exame: 'Hemograma completo', status: 'Resultado novo · revisar', cor: '#BE3329' },
    { nome: 'Carlos Mendes', exame: 'Ultrassom de tireoide', status: 'Laudo anexado · revisar', cor: '#BE3329' },
    { nome: 'Paulo Siqueira', exame: 'Glicemia em jejum', status: 'Aguardando coleta', cor: '#8F5C00' }
  ],

  /* Financeiro */
  consultasMes: [
    { mes: 'JUL', n: 38, h: 121 }, { mes: 'AGO', n: 41, h: 131 }, { mes: 'SET', n: 44, h: 140 },
    { mes: 'OUT', n: 40, h: 128 }, { mes: 'NOV', n: 47, h: 150 }, { mes: 'DEZ', n: 52, h: 166 }
  ],
  aReceber: [
    { fonte: 'Convênio Alfa', tipo: 'Convênio', valor: 'R$ 4.120', ate: 'até 10/01' },
    { fonte: 'Saúde Vida', tipo: 'Convênio', valor: 'R$ 2.880', ate: 'até 15/01' },
    { fonte: 'Particular · PIX', tipo: 'Particular', valor: 'R$ 1.350', ate: 'até 20/12' }
  ],

  /* Locais de atendimento da Dra. Helena */
  locais: [
    { tipo: 'CLÍNICA', nome: 'Clínica Aurora', end: 'Rua das Acácias, 120 · São Paulo', dias: 'Seg, ter e qui' },
    { tipo: 'HOSPITAL', nome: 'Hospital Serra', end: 'Av. Central, 900 · São Paulo', dias: 'Seg à tarde' },
    { tipo: 'REMOTO', nome: 'Atendimento remoto', end: 'Teleconsulta pelo app', dias: 'Qua e sex' }
  ]
};
