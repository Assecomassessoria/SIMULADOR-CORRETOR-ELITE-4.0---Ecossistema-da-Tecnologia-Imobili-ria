import { jsPDF } from "jspdf";
import { OFFICIAL_LOGO_LOCAL, OFFICIAL_LOGO_PWA, OFFICIAL_LOGO_URL } from "@/components/SystemLogo";
import {
  getImobiliariaConfig,
  hasImobiliariaHeaderBranding,
  buildImobiliariaHeaderSubtitle,
  type ImobiliariaConfig,
} from "@/lib/imobiliariaConfig";

export interface ManualSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  tip?: string;
  table?: {
    headers: string[];
    rows: string[][];
    colWidths?: number[];
  };
}

export interface ManualChapter {
  number: number;
  title: string;
  subtitle: string;
  intro: string;
  sections: ManualSection[];
}

export const MANUAL_PDF_FILENAME = "Manual_Completo_Simulador_Corretor_Elite_4.0.pdf";
export const MANUAL_WATERMARK_TEXT =
  "SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS";

export const MANUAL_CHAPTERS: ManualChapter[] = [
  {
    number: 1,
    title: "Visão Geral e Arquitetura do Sistema",
    subtitle: "Conheça o ecossistema completo do Simulador Corretor de Elite 4.0",
    intro:
      "O Simulador Corretor de Elite 4.0 foi desenvolvido pela INFORMETEC para transformar o atendimento imobiliário em uma apresentação consultiva, transparente e de alta conversão. Seu propósito central é mostrar o cenário financeiro real ao comprador — do financiamento habitacional à composição da entrada, evolução de obra, pró-soluto e proposta final.",
    sections: [
      {
        heading: "1.1 Perfis de Utilização",
        table: {
          headers: ["Perfil", "Identificação", "Escopo de Acesso"],
          colWidths: [42, 34, 104],
          rows: [
            [
              "Corretor Autônomo",
              "CORR-XXXX",
              "Ambiente individual isolado para simulações, propostas, pró-soluto, gestão de vendas e CRM.",
            ],
            [
              "Imobiliária / Gestor",
              "IMOB-XXXX",
              "Gestão da equipe vinculada, personalização de marca/cores/logo no Firebase e controle de planos.",
            ],
            [
              "Administrador Master",
              "Conta Verificada",
              "Controle integral dos bancos de acesso (Corretor Elite, Administrativo e Imobiliárias), regras MCMV e auditoria.",
            ],
            [
              "Visitante / Demo",
              "Modo Demonstração",
              "Navegação orientada em modo leitura para conhecer os módulos antes da contratação da licença.",
            ],
          ],
        },
      },
      {
        heading: "1.2 Mapa de Navegação da Interface",
        bullets: [
          "Barra Superior (Header): exibe a identidade visual oficial (ou da imobiliária personalizada), Tour Guiado, Central de Marketing, Download do PDF de Marketing, Download do Manual Completo em PDF, Luiza IA, Canal de Sugestões, Minha Conta/Segurança, Painel Comercial, Banco de Acessos (Master/ADM) e Configurações Administrativas.",
          "Barra Inferior Fixa: troca instantânea entre Simulação, Pró Soluto, Gestão, Dashboard, CRM, Calculadora Financeira Popup e botão Sair.",
          "Aplicativo PWA Responsivo: funciona em Computador, Tablet e Smartphone, podendo ser instalado na tela inicial para acesso rápido em plantões de vendas.",
        ],
        tip: "Dica: Utilize o botão de Tour Guiado no topo do painel sempre que integrar um novo corretor à equipe — em cerca de 1 minuto o tour percorre todas as abas principais.",
      },
    ],
  },
  {
    number: 2,
    title: "Acesso, Login Híbrido e Segurança",
    subtitle: "Autenticação segura, isolamento multi-tenant e proteção de credenciais",
    intro:
      "O acesso ao Simulador Corretor de Elite 4.0 combina praticidade com segurança de nível corporativo. Cada contrato autorizado no site oficial simuladorcorretorelite.com.br recebe identificação única e dados completamente isolados.",
    sections: [
      {
        heading: "2.1 Modos de Entrada na Tela de Login",
        bullets: [
          "Entrar com Google (Firebase Auth): autentica com 1 clique utilizando a conta Google verificada vinculada ao contrato do corretor ou da imobiliária.",
          "E-mail e Senha Pessoal: permite criar e utilizar uma senha própria (mínimo de 8 caracteres com letras e números), com verificação obrigatória de e-mail e recuperação de senha.",
          "Licença ELITE-XXXXXXXX e PIN de 6 Dígitos: fluxo de liberação comercial com contagem de validade e alerta automático nos últimos 3 dias.",
          "Biometria (WebAuthn): suporte a desbloqueio biométrico em dispositivos compatíveis após o primeiro acesso autorizado.",
          "Modo Visitante / Demonstração: apresenta as telas principais sem expor ou alterar dados de clientes reais.",
        ],
      },
      {
        heading: "2.2 Minha Conta, ID Próprio e Senha Pessoal",
        steps: [
          "Clique no botão com seu ID (ex.: CORR-XXXX ou ícone de chave) na barra superior.",
          "Confira seu perfil autorizado, código de cadastro, papel (Corretor, Imobiliária ou Master) e status da conta.",
          "Cadastre ou atualize sua senha pessoal ou vincule sua conta Google para alternar entre os dois métodos quando desejar.",
        ],
        tip: "Segurança & LGPD: Nunca compartilhe sua senha pessoal, senha administrativa ou licença comercial. Cada usuário responde pelos dados de clientes registrados em sua conta.",
      },
    ],
  },
  {
    number: 3,
    title: "Simulação Técnica Completa (5 Blocos)",
    subtitle: "O motor principal de atendimento da aprovação CAIXA até a entrega das chaves",
    intro:
      "A aba Simulação abre a Simulação Técnica Completa, organizada em 5 blocos lógicos que conduzem o corretor desde os dados do empreendimento até a composição detalhada da entrada, pós-entrega, propostas em PDF e documentos oficiais CAIXA.",
    sections: [
      {
        heading: "3.1 Estrutura dos 5 Blocos",
        steps: [
          "Bloco 1 — Identificação & Tabela de Vendas: informe Empreendimento, Torre/Unidade, Área (m²), Cliente, Corretor e CRECI. Se houver Tabela de Vendas cadastrada no Painel Administrativo, a busca da unidade preenche automaticamente os valores.",
          "Bloco 2 — Dados CAIXA / Financiamento: registre Valor de Avaliação, Valor de Venda/Lançamento, Aprovação (valor financiado), FGTS, Subsídio Federal (MCMV) e Subsídio Estadual (ex.: Casa Paulista). Use o botão CAIXA SIMULADOR para abrir o portal oficial e transpor os valores aprovados.",
          "Bloco 3 — Composição da Entrada Construtora: configure Ato, Sinal, Parcelas Mensais de Obras, Intermediárias/Balões e Parcela de Chaves. O sistema calcula automaticamente o saldo de entrada necessário.",
          "Bloco 4 — Parcelamento Pós-Entrega / Saldo Residual: defina o prazo e acompanhe o valor estimado das parcelas após o recebimento das chaves.",
          "Bloco 5 — Consolidação, Gráficos e Ações Comerciais: confira o fechamento completo da operação, validade automática da simulação (5 dias) e gere documentos para o cliente.",
        ],
      },
      {
        heading: "3.2 Exportação, Proposta em 1 Clique e Documentos CAIXA",
        bullets: [
          "Gerar PDF (Modelo 01 e Modelo 02): exporta relatório limpo em página A4 com marca d'água suave oficial 'SIMULADOR CORRETOR DE ELITE 4.0 - SIMULAÇÕES PERSONALIZADAS', fotos do empreendimento e do corretor.",
          "Proposta para o Cliente em 1 Clique: preenche automaticamente número da proposta, validade ajustável, construtora, observações, campos de assinatura (Cliente e Corretor/CRECI) e envia via Impressão A4, PDF ou WhatsApp.",
          "Relatório de Vencimentos: projeta o cronograma mês a mês de todas as parcelas previstas na negociação.",
          "Envio Rápido: compartilhe resumo formatado por WhatsApp, E-mail ou QR Code para leitura imediata no celular do comprador.",
          "Documentos Oficiais CAIXA: acesso rápido à Ficha Cadastral CAIXA (padrão e editável), Ficha MO, Declaração de Renda Informal, Declaração de Residência e Carta de Cancelamento SICAQ.",
        ],
      },
    ],
  },
  {
    number: 4,
    title: "Simulação Rápida 4.0 (MCMV 2026 & SBPE)",
    subtitle: "Enquadramento automático em segundos durante o primeiro atendimento",
    intro:
      "Dentro da aba Simulação, a opção Simulação Rápida 4.0 permite calcular em poucos segundos o poder de compra do cliente nas Faixas 1, 2, 3 e 4 (Classe Média) do programa Minha Casa Minha Vida ou no SBPE, nos sistemas PRICE e SAC.",
    sections: [
      {
        heading: "4.1 Passo a Passo para Calcular",
        steps: [
          "Selecione a sub-aba Simulação Rápida 4.0 no topo da tela de Simulação.",
          "Informe a Renda Familiar Bruta, a Idade do comprador mais velho (ou data de nascimento), o Valor do Imóvel e o saldo de FGTS disponível.",
          "Indique se possui dependente/cônjuge ou 3 anos de FGTS (quando aplicável) e escolha o sistema de amortização (PRICE ou SAC).",
          "Clique em CALCULAR SIMULAÇÃO para obter instantaneamente a faixa enquadrada, taxa nominal/efetiva, prazo máximo permitido, subsídio estimado, valor máximo financiado, primeira parcela e entrada necessária.",
        ],
      },
      {
        heading: "4.2 Regras Automáticas do Motor de Cálculo",
        table: {
          headers: ["Regra", "Critério Aplicado no Simulador"],
          colWidths: [48, 132],
          rows: [
            [
              "Comprometimento de Renda",
              "Parcela inicial limitada a 30% da renda familiar bruta informada.",
            ],
            [
              "Cota de Financiamento",
              "Teto padrão de até 80% do valor do imóvel conforme enquadramento da faixa.",
            ],
            [
              "Regra de Idade Máxima",
              "Prazo ajustado automaticamente para que idade + financiamento não ultrapasse 80 anos e 6 meses (teto de 420 meses).",
            ],
            [
              "Faixas MCMV & SBPE",
              "Enquadramento proporcional nas Faixas 1, 2, 3, 4 (MCMV) e migração automática para SBPE acima do teto. Os parâmetros podem ser atualizados pelo administrador no Painel Admin.",
            ],
          ],
        },
        tip: "Dica Comercial: Faça a Simulação Rápida no primeiro atendimento para alinhar expectativa de parcela e entrada; com o cliente engajado, transfira o cenário para a Simulação Técnica completa.",
      },
    ],
  },
  {
    number: 5,
    title: "Simulação Customizável (SAC × PRICE)",
    subtitle: "Comparativo consultivo de sistemas de amortização e percentuais",
    intro:
      "A sub-aba Simulação Customizável coloca os sistemas SAC e PRICE lado a lado, permitindo demonstrar claramente a diferença entre parcelas fixas e parcelas decrescentes, juros totais pagos e impacto no orçamento familiar.",
    sections: [
      {
        heading: "5.1 Quando Utilizar o Comparativo",
        bullets: [
          "Clientes em dúvida entre pagar uma parcela menor no início (PRICE) ou amortizar mais rápido e pagar menos juros ao final (SAC).",
          "Negociações especiais com construtoras que exigem ajuste livre de percentuais de entrada, sinal ou taxa anual.",
          "Demonstração visual do ganho de patrimônio e redução de saldo devedor ao longo dos anos.",
        ],
      },
    ],
  },
  {
    number: 6,
    title: "Pró-Soluto Inteligente (4 Cenários)",
    subtitle: "Estruturação simultânea de 4 opções de parcelamento direto com a construtora",
    intro:
      "A aba Pró Soluto é dedicada à montagem da entrada parcelada direto com a construtora. Em uma única tela o corretor compara 4 cenários comerciais simultâneos e valida o comprometimento de renda do comprador.",
    sections: [
      {
        heading: "6.1 Base Financeira e ITBI + Registro",
        bullets: [
          "Preencha os dados cadastrais (Empreendimento, Cliente, Unidade, Andar, Apto, Consultor e CRECI).",
          "Informe Avaliação CAIXA, Valor de Lançamento, Desconto Construtora, Subsídio Federal, Casa Paulista e Total Financiado.",
          "O sistema calcula automaticamente o saldo de Entrada Construtora, o percentual sobre o imóvel e a previsão de ITBI + Registro (4% automático ou valor manual editável).",
        ],
      },
      {
        heading: "6.2 As 4 Opções de Negociação",
        table: {
          headers: ["Opção", "Foco Comercial", "Principais Parâmetros"],
          colWidths: [24, 62, 94],
          rows: [
            [
              "Opção 1",
              "Quitação 100% durante as Obras",
              "Percentual de Sinal, Intermediárias (valor e qtd), Chaves e número de Mensais de Obra.",
            ],
            [
              "Opção 2",
              "Obras + Parcelamento Pós-Chaves",
              "Adiciona percentual máximo de Pós-Chaves e prazo de parcelas após a entrega das chaves.",
            ],
            [
              "Opção 3",
              "Validação de Renda (Cenário A)",
              "Inclui Renda Familiar, Parcela CAIXA e % máximo de comprometimento para testar viabilidade.",
            ],
            [
              "Opção 4",
              "Validação de Renda (Cenário B)",
              "Segunda combinação independente com teste de renda para oferecer alternativa imediata ao cliente.",
            ],
          ],
        },
        tip: "Recurso de Apresentação: Clique em qualquer uma das 4 opções para abrir em modo expandido (tela cheia), gere o Relatório de Vencimentos específico da opção escolhida ou envie diretamente pelo WhatsApp.",
      },
    ],
  },
  {
    number: 7,
    title: "Gestão de Vendas e Fluxo / Proposta Cliente",
    subtitle: "Montagem de fluxo com divisão automática de saldo e ficha cadastral completa",
    intro:
      "A aba Gestão reúne duas ferramentas essenciais do fechamento imobiliário: o montador interativo de Fluxo / Proposta Cliente (no padrão das tabelas de construtoras) e o cadastro completo de Gestão de Vendas com ficha do comprador.",
    sections: [
      {
        heading: "7.1 Fluxo / Proposta Cliente (Condições Propostas com %)",
        steps: [
          "Informe o Valor do Contrato (R$) e os dados de identificação da proposta.",
          "Preencha as séries padrão (Ato, Mensal, Semestral, Anual, Financiamento, FGTS) ou clique para adicionar novas séries personalizadas.",
          "Automação da Série Mensal: ao digitar ou incluir a série Mensal, o sistema busca automaticamente o Saldo Pendente restante no campo de Valor (editável pelo corretor). Ao informar a Quantidade (QTD), o valor é dividido automaticamente pelo número de parcelas — eliminando cálculos manuais.",
          "Acompanhe a coluna PORC. (%) atualizada em tempo real até atingir 100% do contrato sem diferenças.",
          "Exporte o fluxo pronto via Impressão A4, PDF comercial ou mensagem estruturada para WhatsApp.",
        ],
      },
      {
        heading: "7.2 Cadastro de Vendas e Ficha Cadastral do Comprador",
        bullets: [
          "Registro completo do cliente: dados pessoais, CPF/RG, data de nascimento, profissão, escolaridade, estado civil, regime de casamento e endereço completo.",
          "Informações financeiras: renda bruta/líquida formal e informal, imposto de renda, mês de referência, FGTS (3 anos), dependentes, modalidade e origem do cliente (Facebook, Instagram, Indicação, etc.).",
          "Cálculo automático de desconto comercial (Valor Normal × Valor Venda) e geração da Senha Master da venda.",
          "Busca instantânea por nome, CPF ou e-mail, visualização expandida da ficha, impressão e exportação em CSV.",
        ],
      },
    ],
  },
  {
    number: 8,
    title: "Dashboard Gráfico Executivo",
    subtitle: "Demonstração visual em tempo real de toda a composição da compra",
    intro:
      "A aba Dashboard converte automaticamente os números preenchidos na Simulação Técnica em gráficos limpos e intuitivos, facilitando o entendimento do cliente sobre de onde vem cada recurso da aquisição.",
    sections: [
      {
        heading: "8.1 Indicadores Exibidos Automaticamente",
        bullets: [
          "Composição dos recursos: Financiamento CAIXA, FGTS, Subsídios e Entrada Construtora.",
          "Detalhamento da entrada: Sinal, Parcelas de Obras, Intermediárias e Chaves.",
          "Comparativo estratégico entre Valor de Avaliação e Valor de Lançamento/Venda, destacando potencial de valorização ou desconto comercial.",
        ],
        tip: "Boas Práticas: Sempre que o cliente demonstrar insegurança com muitos números em tabela, abra a aba Dashboard na reunião para explicar visualmente o peso de cada parcela.",
      },
    ],
  },
  {
    number: 9,
    title: "CRM Imobiliário e Integração via Webhooks",
    subtitle: "Organização de construtoras, leads, funil Kanban, tarefas e relatórios",
    intro:
      "A aba CRM centraliza o relacionamento comercial do corretor em 5 sub-abas integradas, permitindo acompanhar cada cliente da primeira interação até a assinatura do contrato.",
    sections: [
      {
        heading: "9.1 Módulos do CRM",
        table: {
          headers: ["Sub-aba", "Finalidade"],
          colWidths: [40, 140],
          rows: [
            ["Construtoras", "Cadastro organizado de construtoras parceiras, contatos e empreendimentos."],
            ["Leads", "Base pesquisável de clientes interessados com cadastro rápido (+ Novo Lead) e edição."],
            ["Kanban", "Quadro visual por etapa do funil para movimentar oportunidades sem perder follow-ups."],
            ["Tarefas", "Agenda de ligações, visitas, envio de simulações e retornos programados."],
            ["Relatórios", "Visão gerencial da carteira, estágios ativos e indicadores de conversão."],
          ],
        },
      },
      {
        heading: "9.2 Integração com CRMs Externos (Webhooks)",
        bullets: [
          "No Painel Administrativo, abra 'Integração CRM (Webhooks)' para ativar envio automático de leads para CVCRM, Anapro ou CRM Customizado.",
          "Informe a URL do endpoint e, se necessário, o Token / API Key (enviado via cabeçalho Bearer).",
          "Use o botão 'Testar Webhook' para validar a comunicação HTTP antes de colocar em produção.",
        ],
      },
    ],
  },
  {
    number: 10,
    title: "Central de Marketing e Luiza IA",
    subtitle: "Produtividade comercial, apresentações e apoio consultivo com inteligência artificial",
    intro:
      "Além das calculadoras financeiras, o Simulador Corretor de Elite 4.0 oferece recursos de comunicação e apoio comercial acessíveis diretamente pela barra superior.",
    sections: [
      {
        heading: "10.1 Ferramentas de Comunicação e IA",
        bullets: [
          "Central de Marketing (ícone Megafone): organiza campanhas, configurações de divulgação e materiais prontos para captação de clientes.",
          "PDF de Marketing do Sistema (ícone Download no topo): gera em 1 clique um folder comercial em PDF apresentando todas as funções do simulador.",
          "Luiza IA (ícone Robô): assistente especializada no mercado imobiliário para esclarecer dúvidas de financiamento, argumentos de venda, contorno de objeções e roteiros de atendimento.",
          "Apresentação Comercial (/apresentacao): tela dedicada para apresentar o sistema ou imóveis de forma elegante em reuniões presenciais ou remotas.",
        ],
      },
    ],
  },
  {
    number: 11,
    title: "Painel Administrativo (Manutenção de Dados)",
    subtitle: "Configuração do empreendimento, corretor, tabelas de vendas e regras MCMV",
    intro:
      "Acessível pelo ícone de engrenagem no topo da tela, o painel 'Manutenção de Dados Empreendimento e Corretores' é protegido por senha administrativa e concentra as configurações operacionais do sistema.",
    sections: [
      {
        heading: "11.1 Recursos Disponíveis no Painel",
        bullets: [
          "Métricas da Plataforma: acompanhamento de corretores ativos, PINs ativos e tentativas WhatsApp.",
          "Dados do Corretor & Empreendimento: preencha Nome do Empreendimento, Nome do Corretor, CRECI/SP e WhatsApp para preenchimento automático nos cabeçalhos e PDFs.",
          "Gestão de Imagens (Upload): arraste e solte a Foto do Empreendimento e a Foto do Corretor (até 5 MB) para exibir no topo e nos documentos gerados.",
          "Tabela de Vendas: importe ou cadastre tabelas de unidades/valores para consulta instantânea dentro da Simulação Técnica.",
          "Motor de Cálculo e Regras do MCMV: ajuste limites de renda familiar, taxas de juros anuais mínimas/máximas, valor teto do imóvel e subsídio de cada faixa.",
          "Alterar Senha Administrativa: permite substituir a senha de acesso ao painel por uma senha própria de no mínimo 6 caracteres.",
        ],
      },
    ],
  },
  {
    number: 12,
    title: "Personalização da Imobiliária e Banco de Dados Firebase",
    subtitle: "Identidade visual própria (White-Label) armazenada na nuvem com segurança",
    intro:
      "Dentro do Painel Administrativo, a seção 'Configuração da Imobiliária (Personalização)' permite que imobiliárias parceiras adaptem a marca, as cores e a logo do simulador — mantendo o visual padrão 'Simulador Corretor de Elite 4.0 — Venda Segura' intacto enquanto nenhuma personalização for ativada.",
    sections: [
      {
        heading: "12.1 Campos de Personalização",
        bullets: [
          "Dados Institucionais: Nome da Imobiliária, Endereço, Contato, E-mail e Site.",
          "Ajuste de Cores (Opcional): marque 'Ajuste de Cores da Imobiliária' para escolher Cor Primária (cabeçalho e menu) e Cor Secundária (destaques e botões) via seletor visual, código hexadecimal (#RRGGBB) ou paletas prontas, com prévia ao vivo do topo.",
          "Logo da Imobiliária: imagem PNG, JPG, WebP ou SVG exibida automaticamente no topo do painel substituindo o cabeçalho padrão quando aplicada.",
          "Restaurar Padrão: 1 clique remove a personalização local e devolve integralmente o nome, logo e paleta originais do Simulador Corretor de Elite 4.0.",
        ],
      },
      {
        heading: "12.2 Banco de Dados de Imobiliárias no Firebase Firestore",
        steps: [
          "Na caixa 'Banco de Dados Firebase — Imobiliárias', clique em 'Conectar Google' caso ainda não esteja autenticado com sua conta Google verificada.",
          "Preencha os dados cadastrais, cores e logo (otimizada automaticamente para armazenamento leve e seguro na nuvem).",
          "Clique em 'Salvar no Firebase & Aplicar' para gravar o cadastro na coleção /imobiliarias e ativar imediatamente no painel, ou em 'Apenas Cadastrar' para salvar na nuvem sem alterar o visual do seu dispositivo atual.",
          "Na lista em tempo real, filtre por nome ou e-mail e utilize os botões 'Aplicar no Painel', 'Editar', 'Novo Cadastro' ou 'Excluir' (com confirmação segura).",
        ],
        tip: "Segurança na Nuvem: As regras do Firestore garantem isolamento por conta verificada, validação estrita de cores hexadecimais, limite de tamanho da logo e controle de status (Ativa/Inativa) exclusivo para administradores.",
      },
    ],
  },
  {
    number: 13,
    title: "Painel Comercial, Multi-Tenant e Gestão de Acessos",
    subtitle: "Controle profissional de licenças, equipes de corretores e auditoria",
    intro:
      "O Simulador Corretor de Elite 4.0 opera em arquitetura Multi-Tenant com bancos dedicados no Firebase Firestore, garantindo que os dados de uma imobiliária ou de um corretor autônomo nunca sejam visíveis para terceiros.",
    sections: [
      {
        heading: "13.1 Bancos de Dados e Painéis de Gestão",
        bullets: [
          "Banco Corretor Elite (/corretor_elite): controla corretores autônomos (tenant próprio) e corretores vinculados a imobiliárias (tenantId da imobiliária), planos, confirmação de pagamento, validade e autorização.",
          "Banco Administrativo (/administrativo): gerencia imobiliárias contratantes (Planos 01 a Master, limite de usuários, código IMOB-XXXX e senha comercial) e administradores da plataforma.",
          "Painel Comercial (ícone Maleta): área para gestão de planos comerciais e liberação de acessos.",
          "Relatório de Auditoria (/relatorio-auditoria): rastreabilidade administrativa restrita a perfis Master e Admin de Imobiliária.",
        ],
      },
    ],
  },
  {
    number: 14,
    title: "Roteiro de Atendimento, FAQ e Suporte Oficial",
    subtitle: "Boas práticas no plantão de vendas e canais de atendimento INFORMETEC",
    intro:
      "Para extrair o máximo resultado do simulador no dia a dia comercial, siga o fluxo recomendado de 5 etapas e consulte os canais oficiais sempre que precisar de implantação, treinamento ou licenciamento.",
    sections: [
      {
        heading: "14.1 Fluxo Recomendado em 5 Passos na Mesa de Negociação",
        steps: [
          "Qualificação Rápida (2 min): abra a Simulação Rápida 4.0 para identificar faixa MCMV/SBPE, prazo pela idade e teto de parcela.",
          "Simulação Técnica Detalhada: transporte a aprovação CAIXA, FGTS e subsídios para a Simulação Técnica e estruture a Entrada Construtora.",
          "Demonstração Visual: mostre a aba Dashboard e, se necessário, compare 4 cenários no Pró-Soluto ou monte o Fluxo / Proposta Cliente com divisão automática da Série Mensal.",
          "Entrega Profissional: gere a Proposta em 1 Clique ou o PDF oficial com marca d'água e envie no WhatsApp do cliente na hora.",
          "Pós-Atendimento: salve o lead no CRM Kanban, agende tarefa de retorno e registre a venda concluída na aba Gestão.",
        ],
      },
      {
        heading: "14.2 Perguntas Frequentes (FAQ)",
        table: {
          headers: ["Dúvida Comum", "Orientação Rápida"],
          colWidths: [64, 116],
          rows: [
            [
              "Alterar configuração da imobiliária muda o padrão de todos?",
              "Não. O padrão 'Simulador Corretor de Elite 4.0 — Venda Segura' permanece intacto até que uma imobiliária seja aplicada no dispositivo.",
            ],
            [
              "Como dividir o saldo restante na Série Mensal sem calculadora?",
              "Na aba Gestão > Fluxo / Proposta Cliente, ao digitar/incluir a série Mensal o Saldo Pendente é preenchido automaticamente e dividido ao informar a QTD.",
            ],
            [
              "Como salvar imobiliárias na nuvem?",
              "Em Configurações Administrativas > Configuração da Imobiliária, conecte sua conta Google verificada e clique em 'Salvar no Firebase'.",
            ],
            [
              "Preciso instalar algo no celular?",
              "Não obrigatoriamente. O app funciona no navegador e pode ser adicionado à tela inicial como PWA.",
            ],
          ],
        },
      },
      {
        heading: "14.3 Canais Oficiais de Suporte e Licenciamento",
        bullets: [
          "Site Oficial: www.simuladorcorretorelite.com.br",
          "Responsável Comercial: Lourenço Junior — Consultor Imobiliário (CRECI/SP 237.626-F)",
          "WhatsApp Comercial & Suporte: (11) 94677-0656",
          "E-mail Oficial: lourenco.consultorimob@gmail.com",
          "Tecnologia & Desenvolvimento: INFORMETEC - Tecnologia em Informações (CNPJ 00.921.557/0001-65) | Apoio TI: Rodrigo Dias",
        ],
      },
    ],
  },
];

async function loadImageDataUrl(sources: string[]): Promise<string | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }
  for (const src of sources) {
    if (!src) continue;
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = "anonymous";
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Image load failed"));
        el.src = src;
      });

      const maxDim = 320;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round((img.width || maxDim) * scale));
      const h = Math.max(1, Math.round((img.height || maxDim) * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.drawImage(img, 0, 0, w, h);
      return canvas.toDataURL("image/png");
    } catch {
      // Try next fallback
    }
  }
  return null;
}

export interface ManualPdfBuildResult {
  doc: jsPDF;
  totalPages: number;
  tocEntries: Array<{ number: number; title: string; subtitle: string; page: number }>;
}

/**
 * Builds the complete A4 PDF document for Simulador Corretor de Elite 4.0.
 * Separated from `doc.save(...)` so it can be unit-tested cleanly.
 */
export async function buildManualCompletoPdf(options?: {
  imobiliaria?: ImobiliariaConfig | null;
  skipLogoLoad?: boolean;
}): Promise<ManualPdfBuildResult> {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  const margin = 15;
  const contentW = pageW - margin * 2;
  const contentTop = 30;
  const contentBottom = pageH - 22;

  const NAVY: [number, number, number] = [8, 20, 43];
  const NAVY_LIGHT: [number, number, number] = [20, 41, 78];
  const GOLD: [number, number, number] = [200, 161, 70];
  const GOLD_SOFT: [number, number, number] = [238, 209, 128];
  const SLATE_DARK: [number, number, number] = [15, 23, 42];
  const SLATE_TEXT: [number, number, number] = [51, 65, 85];
  const SLATE_MUTED: [number, number, number] = [100, 116, 139];
  const BORDER_LIGHT: [number, number, number] = [203, 213, 225];
  const BG_SOFT: [number, number, number] = [248, 250, 252];
  const TIP_BG: [number, number, number] = [254, 249, 231];
  const TIP_BORDER: [number, number, number] = [217, 169, 56];

  const activeImob = options?.imobiliaria !== undefined ? options.imobiliaria : getImobiliariaConfig();
  const hasBrand = hasImobiliariaHeaderBranding(activeImob);
  const brandTitle =
    hasBrand && activeImob?.nome?.trim()
      ? activeImob.nome.trim().toUpperCase()
      : "SIMULADOR CORRETOR DE ELITE 4.0";
  const brandSubtitle =
    hasBrand && activeImob?.nome?.trim()
      ? buildImobiliariaHeaderSubtitle(activeImob)
      : "VENDA SEGURA — INFORMETEC";

  const logoSources =
    hasBrand && activeImob?.logo
      ? [activeImob.logo, OFFICIAL_LOGO_LOCAL, OFFICIAL_LOGO_PWA, OFFICIAL_LOGO_URL]
      : [OFFICIAL_LOGO_LOCAL, OFFICIAL_LOGO_PWA, OFFICIAL_LOGO_URL];

  const logoDataUrl = options?.skipLogoLoad ? null : await loadImageDataUrl(logoSources);

  // =========================================================================
  // PAGE 1: INSTITUTIONAL COVER PAGE
  // =========================================================================
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageW, pageH, "F");

  doc.setFillColor(...GOLD);
  doc.rect(0, 0, pageW, 4, "F");
  doc.rect(0, pageH - 4, pageW, 4, "F");

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.45);
  doc.roundedRect(12, 12, pageW - 24, pageH - 24, 3, 3, "S");

  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(pageW / 2 - 22, 30, 44, 44, 6, 6, "F");
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.9);
    doc.roundedRect(pageW / 2 - 22, 30, 44, 44, 6, 6, "S");
    doc.addImage(logoDataUrl, "PNG", pageW / 2 - 19, 33, 38, 38, undefined, "FAST");
  } else {
    doc.setFillColor(...NAVY_LIGHT);
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.9);
    doc.roundedRect(pageW / 2 - 20, 32, 40, 40, 6, 6, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...GOLD_SOFT);
    doc.text("4.0", pageW / 2, 56, { align: "center" });
  }

  doc.setFillColor(...NAVY_LIGHT);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.roundedRect(pageW / 2 - 48, 86, 96, 9, 4, 4, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(...GOLD_SOFT);
  doc.text("DOCUMENTAÇÃO OFICIAL DO USUÁRIO", pageW / 2, 91.9, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(255, 255, 255);
  doc.text("MANUAL COMPLETO", pageW / 2, 114, { align: "center" });

  doc.setFontSize(17);
  doc.setTextColor(...GOLD_SOFT);
  const titleLines = doc.splitTextToSize(brandTitle, contentW - 14);
  doc.text(titleLines, pageW / 2, 126, { align: "center" });

  const afterTitleY = 126 + titleLines.length * 7.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(203, 213, 225);
  doc.text(brandSubtitle, pageW / 2, afterTitleY + 2, { align: "center" });

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.7);
  doc.line(pageW / 2 - 36, afterTitleY + 11, pageW / 2 + 36, afterTitleY + 11);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(10);
  doc.setTextColor(226, 232, 240);
  const quoteLines = doc.splitTextToSize(
    '"O diferencial do seu simulador não é apenas mostrar o valor da parcela, mas mostrar o cenário real para o cliente."',
    contentW - 26,
  );
  doc.text(quoteLines, pageW / 2, afterTitleY + 22, { align: "center" });

  const summaryY = Math.max(178, afterTitleY + 38);
  doc.setFillColor(...NAVY_LIGHT);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin + 6, summaryY, contentW - 12, 58, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...GOLD_SOFT);
  doc.text("O QUE VOCÊ ENCONTRA NESTE MANUAL (14 CAPÍTULOS)", pageW / 2, summaryY + 9, {
    align: "center",
  });

  const leftHighlights = [
    "•  Acesso Híbrido, Google Auth & Segurança",
    "•  Simulação Técnica (5 Blocos) & PDFs CAIXA",
    "•  Simulação Rápida 4.0 (MCMV 2026 & SBPE)",
    "•  Simulação Customizável (SAC × PRICE)",
    "•  Pró-Soluto Inteligente (4 Cenários)",
  ];
  const rightHighlights = [
    "•  Gestão & Fluxo com Saldo Automático",
    "•  Dashboard Gráfico & CRM com Kanban",
    "•  Central de Marketing & Luiza IA",
    "•  Personalização da Imobiliária + Firebase",
    "•  Multi-Tenant, FAQ & Suporte Oficial",
  ];

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.4);
  doc.setTextColor(226, 232, 240);
  let hy = summaryY + 18;
  for (let i = 0; i < leftHighlights.length; i++) {
    doc.text(leftHighlights[i], margin + 12, hy);
    doc.text(rightHighlights[i], pageW / 2 + 2, hy);
    hy += 7.4;
  }

  const generatedAt = new Date().toLocaleDateString("pt-BR");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(`Edição Atualizada · Gerado em ${generatedAt}`, pageW / 2, 256, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...GOLD_SOFT);
  doc.text("INFORMETEC - Tecnologia em Informações · CNPJ 00.921.557/0001-65", pageW / 2, 265, {
    align: "center",
  });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "Lourenço Junior (CRECI/SP 237.626-F) · WhatsApp (11) 94677-0656 · simuladorcorretorelite.com.br",
    pageW / 2,
    272,
    { align: "center" },
  );

  // =========================================================================
  // PAGE 2: RESERVED FOR TABLE OF CONTENTS (FILLED AFTER RENDERING CHAPTERS)
  // =========================================================================
  doc.addPage();
  const tocPageNumber = doc.getNumberOfPages();

  // =========================================================================
  // CHAPTERS 1..14
  // =========================================================================
  const tocEntries: Array<{ number: number; title: string; subtitle: string; page: number }> = [];
  let cursorY = contentTop;

  const startNewPage = () => {
    doc.addPage();
    cursorY = contentTop;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > contentBottom) {
      startNewPage();
    }
  };

  for (const chapter of MANUAL_CHAPTERS) {
    startNewPage();
    tocEntries.push({
      number: chapter.number,
      title: chapter.title,
      subtitle: chapter.subtitle,
      page: doc.getNumberOfPages(),
    });

    doc.setFillColor(...NAVY);
    doc.roundedRect(margin, cursorY, contentW, 21, 2.5, 2.5, "F");
    doc.setFillColor(...GOLD);
    doc.rect(margin, cursorY, 3.2, 21, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...GOLD_SOFT);
    doc.text(`CAPÍTULO ${String(chapter.number).padStart(2, "0")}`, margin + 7, cursorY + 6.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text(chapter.title, margin + 7, cursorY + 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(203, 213, 225);
    doc.text(chapter.subtitle, margin + 7, cursorY + 18.2);

    cursorY += 26;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    doc.setTextColor(...SLATE_TEXT);
    const introLines = doc.splitTextToSize(chapter.intro, contentW);
    ensureSpace(introLines.length * 4.7 + 4);
    doc.text(introLines, margin, cursorY);
    cursorY += introLines.length * 4.7 + 5;

    for (const section of chapter.sections) {
      ensureSpace(16);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...NAVY);
      doc.text(section.heading, margin, cursorY);
      doc.setDrawColor(...GOLD);
      doc.setLineWidth(0.35);
      doc.line(margin, cursorY + 1.8, margin + contentW, cursorY + 1.8);
      cursorY += 7;

      if (section.paragraphs) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.setTextColor(...SLATE_TEXT);
        for (const p of section.paragraphs) {
          const lines = doc.splitTextToSize(p, contentW);
          ensureSpace(lines.length * 4.6 + 3);
          doc.text(lines, margin, cursorY);
          cursorY += lines.length * 4.6 + 3;
        }
      }

      if (section.bullets) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.9);
        doc.setTextColor(...SLATE_TEXT);
        for (const b of section.bullets) {
          const lines = doc.splitTextToSize(b, contentW - 7);
          const blockH = lines.length * 4.5 + 2.2;
          ensureSpace(blockH);
          doc.setFillColor(...GOLD);
          doc.circle(margin + 2, cursorY - 1.2, 0.9, "F");
          doc.text(lines, margin + 6, cursorY);
          cursorY += blockH;
        }
        cursorY += 2;
      }

      if (section.steps) {
        for (let i = 0; i < section.steps.length; i++) {
          const stepText = section.steps[i];
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.9);
          const lines = doc.splitTextToSize(stepText, contentW - 11);
          const blockH = Math.max(7, lines.length * 4.5 + 2.6);
          ensureSpace(blockH);

          doc.setFillColor(...NAVY);
          doc.roundedRect(margin, cursorY - 3.6, 6.2, 5.4, 1.2, 1.2, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7.6);
          doc.setTextColor(...GOLD_SOFT);
          doc.text(String(i + 1), margin + 3.1, cursorY + 0.1, { align: "center" });

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.9);
          doc.setTextColor(...SLATE_TEXT);
          doc.text(lines, margin + 9.2, cursorY);
          cursorY += blockH;
        }
        cursorY += 2;
      }

      if (section.table) {
        const { headers, rows } = section.table;
        const colWidths =
          section.table.colWidths && section.table.colWidths.length === headers.length
            ? section.table.colWidths
            : headers.map(() => contentW / headers.length);

        const drawTableHeader = () => {
          ensureSpace(14);
          doc.setFillColor(...NAVY);
          doc.rect(margin, cursorY, contentW, 7.2, "F");
          doc.setFont("helvetica", "bold");
          doc.setFontSize(8.1);
          doc.setTextColor(...GOLD_SOFT);
          let cx = margin;
          for (let c = 0; c < headers.length; c++) {
            doc.text(headers[c], cx + 2.5, cursorY + 4.9);
            cx += colWidths[c];
          }
          cursorY += 7.2;
        };

        drawTableHeader();

        for (let r = 0; r < rows.length; r++) {
          const row = rows[r];
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.3);
          const cellLines = row.map((cell, c) =>
            doc.splitTextToSize(cell, Math.max(12, colWidths[c] - 5)),
          );
          const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
          const rowH = maxLines * 4.2 + 3.6;

          if (cursorY + rowH > contentBottom) {
            startNewPage();
            drawTableHeader();
          }

          if (r % 2 === 0) {
            doc.setFillColor(...BG_SOFT);
            doc.rect(margin, cursorY, contentW, rowH, "F");
          }
          doc.setDrawColor(...BORDER_LIGHT);
          doc.setLineWidth(0.2);
          doc.rect(margin, cursorY, contentW, rowH, "S");

          let cx = margin;
          for (let c = 0; c < row.length; c++) {
            if (c > 0) {
              doc.line(cx, cursorY, cx, cursorY + rowH);
            }
            doc.setFont("helvetica", c === 0 ? "bold" : "normal");
            doc.setFontSize(8.3);
            doc.setTextColor(...(c === 0 ? SLATE_DARK : SLATE_TEXT));
            doc.text(cellLines[c], cx + 2.5, cursorY + 4.6);
            cx += colWidths[c];
          }
          cursorY += rowH;
        }
        cursorY += 4.5;
      }

      if (section.tip) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.6);
        const tipLines = doc.splitTextToSize(section.tip, contentW - 10);
        const tipH = tipLines.length * 4.4 + 6.5;
        ensureSpace(tipH + 2);

        doc.setFillColor(...TIP_BG);
        doc.setDrawColor(...TIP_BORDER);
        doc.setLineWidth(0.35);
        doc.roundedRect(margin, cursorY, contentW, tipH, 2, 2, "FD");
        doc.setFillColor(...TIP_BORDER);
        doc.rect(margin, cursorY, 2.5, tipH, "F");

        doc.setTextColor(120, 82, 12);
        doc.text(tipLines, margin + 5.5, cursorY + 5.2);
        cursorY += tipH + 4.5;
      }

      cursorY += 2;
    }
  }

  // =========================================================================
  // FILL PAGE 2: TABLE OF CONTENTS WITH EXACT PAGE NUMBERS
  // =========================================================================
  doc.setPage(tocPageNumber);
  let tocY = contentTop + 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(...NAVY);
  doc.text("SUMÁRIO COMPLETO", margin, tocY);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.8);
  doc.line(margin, tocY + 3, margin + 56, tocY + 3);
  tocY += 11;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.8);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(
    "Guia estruturado de todos os módulos, fluxos de cálculo, integrações e configurações do sistema.",
    margin,
    tocY,
  );
  tocY += 9;

  for (const entry of tocEntries) {
    doc.setFillColor(...BG_SOFT);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.2);
    doc.roundedRect(margin, tocY - 4.2, contentW, 13.8, 1.8, 1.8, "FD");

    doc.setFillColor(...NAVY);
    doc.roundedRect(margin + 2, tocY - 2.6, 9, 10.6, 1.2, 1.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.8);
    doc.setTextColor(...GOLD_SOFT);
    doc.text(String(entry.number).padStart(2, "0"), margin + 6.5, tocY + 3.8, { align: "center" });

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.4);
    doc.setTextColor(...NAVY);
    doc.text(entry.title, margin + 14, tocY + 1.2);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.8);
    doc.setTextColor(...SLATE_MUTED);
    const shortSub =
      entry.subtitle.length > 78 ? `${entry.subtitle.slice(0, 75)}...` : entry.subtitle;
    doc.text(shortSub, margin + 14, tocY + 6.3);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.2);
    doc.setTextColor(146, 114, 24);
    doc.text(`Pág. ${entry.page}`, pageW - margin - 3, tocY + 3.8, { align: "right" });

    tocY += 15.6;
  }

  // =========================================================================
  // FINAL PASS: HEADERS, FOOTERS & SUBTLE WATERMARK ON ALL CONTENT PAGES (2..N)
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(180, 188, 200);
    doc.text(MANUAL_WATERMARK_TEXT, pageW / 2, pageH - 16.2, { align: "center" });

    doc.setFillColor(...NAVY);
    doc.rect(0, 0, pageW, 20, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, 20, pageW, 1.1, "F");

    if (logoDataUrl) {
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(margin, 3.5, 13, 13, 2, 2, "F");
      doc.addImage(logoDataUrl, "PNG", margin + 1, 4.5, 11, 11, undefined, "FAST");
    }

    const headerTextX = logoDataUrl ? margin + 16 : margin;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...GOLD_SOFT);
    doc.text(`MANUAL COMPLETO  ·  ${brandTitle}`, headerTextX, 9.8);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(203, 213, 225);
    doc.text(brandSubtitle, headerTextX, 15.2);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...GOLD);
    doc.text(`Página ${p} de ${totalPages}`, pageW - margin, 12.2, { align: "right" });

    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 13.5, pageW - margin, pageH - 13.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(...NAVY);
    doc.text("SIMULADOR CORRETOR DE ELITE 4.0  ·  VENDA SEGURA", margin, pageH - 8.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `simuladorcorretorelite.com.br  |  (11) 94677-0656  |  Pág. ${p}/${totalPages}`,
      pageW - margin,
      pageH - 8.5,
      { align: "right" },
    );
  }

  return { doc, totalPages, tocEntries };
}

/**
 * Generates and downloads the complete user manual PDF directly in the browser.
 */
export async function exportManualCompletoPdf(
  imobiliaria?: ImobiliariaConfig | null,
): Promise<{ totalPages: number; filename: string }> {
  const { doc, totalPages } = await buildManualCompletoPdf({ imobiliaria });
  doc.save(MANUAL_PDF_FILENAME);
  return { totalPages, filename: MANUAL_PDF_FILENAME };
}
