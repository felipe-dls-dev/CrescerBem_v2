import type { ReactNode } from 'react';

/** Link interno (rota por hash). Fica como <a> de verdade: abre com teclado, leitor de tela e "abrir em nova aba". */
export function Link({ to, className, children, ariaLabel, tour }: { to: string; className?: string; children: ReactNode; ariaLabel?: string; tour?: string }) {
  return (
    <a className={className} href={`#/${to}`} aria-label={ariaLabel} data-tour={tour}>
      {children}
    </a>
  );
}
