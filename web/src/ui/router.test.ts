import { describe, expect, it } from 'vitest';
import { navMotion, screenLevel } from './router';

describe('screenLevel', () => {
  it('abas são nível 0, telas abertas a partir delas nível 1, formulários nível 2', () => {
    for (const tab of ['hoje', 'calendario', 'bebe', 'saude', 'alimentacao', 'relatorio', 'gestacao', '']) expect(screenLevel(tab)).toBe(0);
    for (const screen of ['sono', 'ajustes', 'bebe/marcos', 'gestacao/checklist', 'gestacao/editar', 'busca']) expect(screenLevel(screen)).toBe(1);
    expect(screenLevel('form/MOMENT')).toBe(2);
  });
});

describe('navMotion', () => {
  it('não anima na primeira carga nem quando a tela é a mesma', () => {
    expect(navMotion(null, 'hoje')).toBe('none');
    expect(navMotion('sono', 'sono')).toBe('none');
  });

  it('descer de nível avança, subir volta', () => {
    expect(navMotion('hoje', 'sono')).toBe('forward');
    expect(navMotion('sono', 'form/SLEEP')).toBe('forward');
    expect(navMotion('hoje', 'form/MOMENT')).toBe('forward');
    expect(navMotion('form/SLEEP', 'sono')).toBe('back');
    expect(navMotion('sono', 'saude')).toBe('back');
    expect(navMotion('form/MOMENT', 'hoje')).toBe('back');
  });

  it('no mesmo nível só troca (abas entre si, telas entre si)', () => {
    expect(navMotion('hoje', 'calendario')).toBe('swap');
    expect(navMotion('saude', 'gestacao')).toBe('swap');
    expect(navMotion('sono', 'fraldas')).toBe('swap');
    expect(navMotion('form/SLEEP', 'form/DIAPER')).toBe('swap');
  });
});
