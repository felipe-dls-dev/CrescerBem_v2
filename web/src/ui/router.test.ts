import { describe, expect, it } from 'vitest';
import { isBabyOnlyPath, isTabOfProfile, navMotion, screenLevel } from './router';

describe('perfis: telas que só existem para um deles', () => {
  it('Bebê, Rotina e Fraldas são só do bebê (inclusive as telas dentro de Bebê); Sono e Hoje valem para os dois', () => {
    for (const path of ['bebe', 'bebe/marcos', 'alimentacao', 'fraldas']) expect(isBabyOnlyPath(path), path).toBe(true);
    for (const path of ['hoje', 'sono', 'saude', 'calendario', 'relatorio', 'gestacao', 'temperatura', 'form/FEEDING']) expect(isBabyOnlyPath(path), path).toBe(false);
  });

  it('abas exclusivas: Bebê e Rotina são do bebê; Gestação (só a aba) é da mãe', () => {
    expect(isTabOfProfile('bebe', false)).toBe(true);
    expect(isTabOfProfile('alimentacao', false)).toBe(true);
    expect(isTabOfProfile('gestacao', true)).toBe(true);
    // O que os dois perfis têm não conta, nem as telas dentro de uma aba.
    for (const mother of [true, false]) for (const path of ['hoje', 'calendario', 'saude', 'relatorio']) expect(isTabOfProfile(path, mother), `${path} ${mother}`).toBe(false);
    expect(isTabOfProfile('gestacao/checklist', true)).toBe(false);
    expect(isTabOfProfile('bebe/marcos', false)).toBe(false);
    // Cada aba é só de um dos perfis.
    expect(isTabOfProfile('gestacao', false)).toBe(false);
    expect(isTabOfProfile('bebe', true)).toBe(false);
  });
});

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
