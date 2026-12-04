// Exames de rotina do pré-natal, por período, como a Caderneta Brasileira da Gestante lista.
//
// Fonte: Caderneta Brasileira da Gestante, Ministério da Saúde, 2026, seção 4.2.1 "Exames e cuidados de rotina que podem
// ser indicados no pré-natal" (e 4.2.2, os exames do pré-natal de alto risco). Os nomes e as condições são os da caderneta
// ("em casos suspeitos", "para gestantes com fator Rh negativo"...). O app NÃO guarda valores de referência: resultado é o
// que o laboratório entregou, e quem interpreta é a equipe. Aguarda revisão do profissional de saúde.

export type ExamPeriod = 'T1' | 'T2' | 'T3' | 'BIRTH' | 'OTHER';

export interface ExamSuggestion {
  key: string;
  name: string;
  /** A condição da caderneta, quando o exame não vale para todas. */
  note?: string;
}

export const EXAMS_SOURCE = 'Caderneta Brasileira da Gestante (Ministério da Saúde, 2026), seção 4.2';

export const EXAM_PERIOD_LABEL: Record<ExamPeriod, string> = {
  T1: '1º trimestre ou 1ª consulta de pré-natal',
  T2: '2º trimestre',
  T3: '3º trimestre',
  BIRTH: 'No parto ou pós-parto imediato',
  OTHER: 'Outros exames',
};

export const EXAMS_NOTE =
  'Esta é a lista de exames de rotina que a caderneta diz que podem ser indicados em cada fase. Quem pede os exames é a sua equipe de saúde, de acordo com a sua situação: o Crescer Bem só ajuda você a anotar o que foi pedido, feito e o resultado. Ele não interpreta resultados nem traz valores de referência.';

const e = (key: string, name: string, note?: string): ExamSuggestion => ({ key, name, ...(note ? { note } : {}) });

export const EXAM_SUGGESTIONS: Record<Exclude<ExamPeriod, 'OTHER'>, ExamSuggestion[]> = {
  T1: [
    e('t1-gravidez', 'Teste rápido de gravidez'),
    e('t1-hemograma', 'Hemograma (hemoglobina e hematócrito)'),
    e('t1-tipagem', 'Tipagem sanguínea (sistema ABO e fator Rh) e teste de Coombs indireto', 'o teste de Coombs indireto é para gestantes com fator Rh negativo'),
    e('t1-eletroforese', 'Eletroforese de hemoglobina'),
    e('t1-glicemia', 'Glicemia em jejum', 'ou Teste Oral de Tolerância à Glicose com 75 g, se a idade gestacional for maior que 24 semanas'),
    e('t1-sifilis', 'Teste rápido para sífilis ou exame VDRL / RPR'),
    e('t1-hiv', 'Teste rápido para HIV ou exame Anti-HIV tipos I e II'),
    e('t1-hepb', 'Teste rápido para hepatite B ou exame de antígeno de superfície da hepatite B (HBsAg)'),
    e('t1-hepc', 'Teste rápido para hepatite C ou exame Anti-HCV'),
    e('t1-toxo', 'Sorologia para toxoplasmose (Imunoglobulina G e M)'),
    e('t1-htlv', 'Teste para HTLV (Vírus Linfotrópico de Células T humanas)'),
    e('t1-urina', 'Exame de urina tipo I e urocultura com antibiograma'),
    e('t1-chagas', 'Teste para doença de Chagas (teste rápido e sorologia para Imunoglobulina G)', 'em casos suspeitos'),
    e('t1-malaria', 'Teste para malária (gota espessa ou teste rápido)', 'em caso de regiões endêmicas'),
    e('t1-us', 'Ultrassonografia obstétrica', 'idealmente entre 7 e 12 semanas de gestação'),
  ],
  T2: [
    e('t2-totg', 'Teste Oral de Tolerância à Glicose com 75 g', 'preferencialmente entre 24 e 28 semanas de gestação'),
    e('t2-coombs', 'Teste de Coombs indireto', 'para gestantes com fator Rh negativo e resultado negativo no primeiro trimestre'),
    e('t2-malaria', 'Teste para malária (gota espessa ou teste rápido)', 'para gestantes de regiões endêmicas'),
    e('t2-toxo', 'Teste para toxoplasmose', 'se a sorologia para Imunoglobulina G não for reagente, indicando suscetibilidade'),
  ],
  T3: [
    e('t3-hemograma', 'Hemograma (hemoglobina e hematócrito)'),
    e('t3-glicemia', 'Glicemia em jejum'),
    e('t3-coombs', 'Teste de Coombs indireto', 'para gestantes com fator Rh negativo e resultado negativo no primeiro trimestre'),
    e('t3-sifilis', 'Teste rápido para sífilis e/ou exame VDRL / RPR'),
    e('t3-hiv', 'Teste rápido para HIV ou exame Anti-HIV tipos I e II'),
    e('t3-toxo', 'Teste para toxoplasmose', 'se a sorologia para Imunoglobulina G não for reagente, indicando suscetibilidade'),
    e('t3-malaria', 'Teste para malária (gota espessa ou teste rápido)', 'para regiões endêmicas'),
    e('t3-urina', 'Exame de urina tipo I e urocultura com antibiograma'),
  ],
  BIRTH: [
    e('b-hiv', 'Teste rápido para HIV'),
    e('b-sifilis', 'Teste rápido para sífilis ou exame VDRL / RPR'),
    e('b-hepb', 'Teste rápido para hepatite B', 'quando não realizado no pré-natal'),
    e('b-hepc', 'Teste rápido para hepatite C', 'quando não realizado no pré-natal'),
  ],
};

/** Exames que a caderneta diz que são pedidos "a partir de indicação clínica" (não são de rotina para todas). */
export const EXAM_CLINICAL: ExamSuggestion[] = [
  e('c-tb', 'Teste para tuberculose'),
  e('c-tsh', 'Exame de hormônio estimulante da tireoide (TSH)', 'quando houver indicação clínica ou conforme protocolos locais'),
  e('c-proteinuria', 'Proteinúria (teste rápido para avaliar perda de proteína na urina)'),
  e('c-clamidia', 'Teste para clamídia e gonorreia'),
  e('c-colo', 'Exame para rastreamento do câncer do colo do útero (Papanicolau ou teste molecular para papilomavírus humano)'),
  e('c-fezes', 'Exame parasitológico de fezes'),
  e('c-secrecao', 'Exame de secreção vaginal'),
];

/** Exames complementares do pré-natal de alto risco, "de acordo com o critério clínico". */
export const EXAM_HIGH_RISK: ExamSuggestion[] = [
  e('h-plaquetas', 'Contagem de plaquetas'),
  e('h-proteinas24h', 'Dosagem de proteínas na urina de 24 horas'),
  e('h-ureia', 'Dosagens de ureia, creatinina e ácido úrico'),
  e('h-ecg', 'Eletrocardiograma'),
  e('h-doppler', 'Ultrassom obstétrico com Doppler'),
  e('h-ctg', 'Cardiotocografia anteparto'),
];

export const ALL_EXAM_SUGGESTIONS: ExamSuggestion[] = [...Object.values(EXAM_SUGGESTIONS).flat(), ...EXAM_CLINICAL, ...EXAM_HIGH_RISK];
