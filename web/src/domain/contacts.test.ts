import { describe, expect, it } from 'vitest';
import {
  CONTACT_NAME_MAX,
  NATIONAL_NUMBERS,
  checkContact,
  chosenMaternity,
  isValidPhone,
  mapsHref,
  phoneDigits,
  phoneHref,
  sortedContacts,
} from './contacts';
import type { Contact } from './types';

const contact = (id: number, kind: Contact['kind'], name: string, chosen = false): Contact => ({ id, kind, name, chosen });

describe('telefone', () => {
  it('link de ligar só com dígitos e o "+" do começo', () => {
    expect(phoneHref('(11) 91234-5678')).toBe('tel:11912345678');
    expect(phoneHref('+55 11 91234-5678')).toBe('tel:+5511912345678');
    expect(phoneHref('0800 722 6001')).toBe('tel:08007226001');
    expect(phoneDigits(' 192 ')).toBe('192');
  });

  it('valida: de 3 a 15 dígitos e só caracteres de telefone', () => {
    expect(isValidPhone('192')).toBe(true);
    expect(isValidPhone('(11) 91234-5678')).toBe(true);
    expect(isValidPhone('+55 11 91234 5678')).toBe(true);
    expect(isValidPhone('12')).toBe(false);
    expect(isValidPhone('1234567890123456')).toBe(false);
    expect(isValidPhone('11 9123x-5678')).toBe(false);
    expect(isValidPhone('javascript:alert(1)')).toBe(false);
  });

  it('o link do mapa codifica o endereço, sem deixar nada solto na URL', () => {
    expect(mapsHref(' Rua das Flores, 10 & Cia #3 ')).toBe('https://www.google.com/maps/search/?api=1&query=Rua%20das%20Flores%2C%2010%20%26%20Cia%20%233');
  });

  it('os telefones nacionais', () => {
    expect(NATIONAL_NUMBERS.map((n) => n.number)).toEqual(['192', '193', '188', '136']);
    for (const n of NATIONAL_NUMBERS) expect(isValidPhone(n.number)).toBe(true);
  });
});

describe('contato', () => {
  it('limpa e confere a entrada, com erro em linguagem simples', () => {
    expect(checkContact({ kind: 'OTHER', name: '   ' })).toEqual({ ok: false, error: 'Digite o nome do contato.' });
    expect(checkContact({ kind: 'OTHER', name: 'Dra. Ana', phone: 'abc' })).toEqual({ ok: false, error: 'Telefone: digite só números, com DDD. Ex.: (11) 91234-5678' });
    expect(checkContact({ kind: 'PEDIATRICIAN', name: '  Dra.   Ana  ', phone: ' (11) 91234-5678 ', address: '  ', notes: ' plantão ' })).toEqual({
      ok: true,
      value: { kind: 'PEDIATRICIAN', name: 'Dra. Ana', phone: '(11) 91234-5678', address: null, notes: 'plantão' },
    });
    const long = checkContact({ kind: 'OTHER', name: 'x'.repeat(200) });
    expect(long.ok && long.value.name.length).toBe(CONTACT_NAME_MAX);
  });

  it('a maternidade escolhida: só vale para o tipo maternidade e marcada', () => {
    expect(chosenMaternity([contact(1, 'MATERNITY', 'A'), contact(2, 'PEDIATRICIAN', 'B', true)])).toBeUndefined();
    expect(chosenMaternity([contact(1, 'MATERNITY', 'A'), contact(2, 'MATERNITY', 'B', true)])?.id).toBe(2);
  });

  it('ordem: a maternidade escolhida primeiro, depois por tipo e nome', () => {
    const list = [
      contact(1, 'OTHER', 'Zélia'),
      contact(2, 'PEDIATRICIAN', 'Dra. Bia'),
      contact(3, 'MATERNITY', 'Maternidade A'),
      contact(4, 'MATERNITY', 'Maternidade B', true),
      contact(5, 'OBSTETRICIAN', 'Dr. Caio'),
      contact(6, 'PEDIATRICIAN', 'Dr. Álvaro'),
    ];
    expect(sortedContacts(list).map((c) => c.name)).toEqual(['Maternidade B', 'Maternidade A', 'Dr. Caio', 'Dr. Álvaro', 'Dra. Bia', 'Zélia']);
  });
});
