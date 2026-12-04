// Ferramentas dos atalhos de Hoje que a pessoa pode esconder ("Personalizar", F0.6 do plano). Esconder só tira o atalho de Hoje: a
// tela continua existindo e dá para abri-la por outros caminhos (Saúde, Gestação, Rotina). O cartão de emergência não se esconde:
// numa urgência ele precisa estar à mão.

export type ToolProfile = 'BABY' | 'MOTHER' | 'BOTH';

export interface TodayTool {
  id: string;
  label: string;
  /** Em qual perfil o atalho aparece em Hoje. */
  profile: ToolProfile;
}

export const TODAY_TOOLS: TodayTool[] = [
  { id: 'busca', label: 'Buscar nos registros', profile: 'BOTH' },
  { id: 'pos-parto', label: 'Pós-parto', profile: 'MOTHER' },
  { id: 'volta-ao-trabalho', label: 'Volta ao trabalho', profile: 'MOTHER' },
  { id: 'meu-sono', label: 'Meu sono', profile: 'MOTHER' },
  { id: 'cartas', label: 'Cartas para o bebê', profile: 'BABY' },
  { id: 'visitas', label: 'Visitas e presentes', profile: 'BOTH' },
  { id: 'dentes', label: 'Dentes de leite', profile: 'BABY' },
  { id: 'livro', label: 'Livro do primeiro ano', profile: 'BABY' },
  { id: 'mesversario', label: 'Foto do mês', profile: 'BABY' },
  { id: 'relato-de-parto', label: 'Relato do parto', profile: 'BABY' },
  { id: 'modo-baba', label: 'Modo babá', profile: 'BABY' },
];

const KNOWN = new Set(TODAY_TOOLS.map((t) => t.id));

/** Lê a lista guardada (ids separados por vírgula), ignorando o que o app não conhece. */
export function parseHiddenTools(raw: string | null | undefined): Set<string> {
  return new Set((raw ?? '').split(',').map((s) => s.trim()).filter((id) => KNOWN.has(id)));
}

export const serializeHiddenTools = (hidden: ReadonlySet<string>): string => TODAY_TOOLS.filter((t) => hidden.has(t.id)).map((t) => t.id).join(',');

/** As ferramentas que valem para o perfil ativo. */
export const toolsFor = (isMother: boolean): TodayTool[] => TODAY_TOOLS.filter((t) => t.profile === 'BOTH' || t.profile === (isMother ? 'MOTHER' : 'BABY'));
