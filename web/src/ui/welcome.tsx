// Tela de boas-vindas (primeiro acesso, ainda sem bebê): o que o app faz, como começar e privacidade.

import { WELCOME_FEATURES, WELCOME_STEPS } from '../content/tour';
import { Texts } from '../domain/texts';
import { Card, DisclaimerCard, Logo } from './components';
import { Icon } from './icons';
import { Link } from './link';

/** Links para a política de privacidade e os termos de uso (páginas públicas, que abrem sem o app). */
export function LegalLinks() {
  return (
    <p className="small-text legal-links">
      <a href="./privacidade.html">Política de privacidade</a>
      <a href="./termos.html">Termos de uso</a>
    </p>
  );
}

export function Welcome() {
  return (
    <>
      <section className="card primary welcome" aria-labelledby="boas-vindas-titulo">
        <Logo size={48} />
        <h1 id="boas-vindas-titulo">Boas-vindas ao Crescer Bem</h1>
        <p>{Texts.WELCOME}</p>
        <p className="label-text">Por onde você quer começar?</p>
        <div className="btn-row">
          <Link className="btn" to="gestacao/editar">
            <Icon name="add" size={20} />
            Estou grávida
          </Link>
          <Link className="btn tonal" to="form/BABY">
            Cadastrar bebê
          </Link>
        </div>
        <p className="small-text muted">“Cadastrar bebê” é para quem já tem o bebê em casa. Quando o bebê nascer, a gestação vira o cadastro dele.</p>
      </section>

      <Card>
        <h2>O que você pode fazer</h2>
        <ul className="feature-list">
          {WELCOME_FEATURES.map((f) => (
            <li key={f.title}>
              <span className="feature-icon" aria-hidden="true">
                <Icon name={f.icon} />
              </span>
              <span>
                <strong style={{ display: 'block' }}>{f.title}</strong>
                <span className="small-text muted">{f.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2>Como começar</h2>
        <ol className="welcome-steps">
          {WELCOME_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </Card>

      <Card>
        <p className="small-text">
          <Icon name="lock" size={16} /> {Texts.PRIVACY_SUMMARY}
        </p>
        <LegalLinks />
      </Card>
      <DisclaimerCard />
    </>
  );
}
