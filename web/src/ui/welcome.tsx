// Tela de boas-vindas (primeiro acesso, ainda sem bebê): o que o app faz, como começar e privacidade.

import { WELCOME_FEATURES, WELCOME_STEPS } from '../content/tour';
import { Texts } from '../domain/texts';
import { Card, DisclaimerCard, Logo } from './components';
import { Icon } from './icons';
import { Link } from './link';

export function Welcome() {
  return (
    <>
      <section className="card primary welcome" aria-labelledby="boas-vindas-titulo">
        <Logo size={48} />
        <h1 id="boas-vindas-titulo">Boas-vindas ao Crescer Bem</h1>
        <p>{Texts.WELCOME}</p>
        <div>
          <Link className="btn" to="form/BABY">
            <Icon name="add" size={20} />
            Cadastrar bebê
          </Link>
        </div>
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
      </Card>
      <DisclaimerCard />
    </>
  );
}
