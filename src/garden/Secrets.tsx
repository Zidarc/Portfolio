import { memo, useEffect, useState } from 'react';
import { jumpOnClick } from './jump.ts';
import { hush, secrets, startOver, useSecrets } from './secrets.ts';
import { Shower } from './Shower.tsx';
import './Secrets.css';

/** How long the note about a find stays up, in ms. */
const NOTE_MS = 6000;

/** The note that says what they just found, and the celebration when that was the last one. */
// (memo, both of these: the page around them re-renders every frame while the flower turns)
export const Found = memo(function Found() {
  const { found, latest } = useSecrets();
  const [party, setParty] = useState(false);
  const secret = secrets.find((s) => s.id === latest);
  const all = found.length === secrets.length;

  useEffect(() => {
    if (!latest) return;
    if (all) setParty(true);
    const t = setTimeout(hush, NOTE_MS);
    return () => clearTimeout(t);
  }, [latest, all]);

  return (
    <>
      <div className="found" role="status">
        {secret && (
          <button key={secret.id} type="button" className="found__note" onClick={hush} title="Close">
            <b>{secret.name}</b>
            <span>{secret.sign}</span>
            <small>
              {found.length} of {secrets.length}
              {all ? ' · determinant 1!' : ''}
            </small>
          </button>
        )}
      </div>
      {party && <Shower many={150} onDone={() => setParty(false)} />}
    </>
  );
});

/** The matrix of finds. */
export const SecretMatrix = memo(function SecretMatrix() {
  const { found } = useSecrets();
  const n = secrets.length;
  const all = found.length === n;
  return (
    <div className="secrets">
      <div className="secrets__matrix" role="img" aria-label={`A diagonal ${n} by ${n} matrix with ${found.length} ones on its diagonal: rank ${found.length}, determinant ${all ? 1 : 0}`}>
        <i>S</i> =
        <span className="secrets__cells" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
          {secrets.flatMap((row, i) =>
            secrets.map((_, j) => {
              const one = i === j && found.includes(row.id);
              return (
                <span key={`${i} ${j}`} className={i === j ? `is-diagonal ${one ? 'is-found' : ''}` : undefined}>
                  {i === j ? Number(one) : '·'}
                </span>
              );
            }),
          )}
        </span>
      </div>
      <p className="secrets__score">
        rank {found.length} · determinant {all ? 1 : 0}
      </p>
      <a href="#clues" onClick={jumpOnClick}>clues ↓</a>
    </div>
  );
});

/** A clue to each secret that's missing, and what the others were. */
export function Clues() {
  const { found } = useSecrets();
  return (
    <div id="clues" className="clues">
      <ol>
        {secrets.map(({ id, name, clue, say }) => (
          <li key={id} className={found.includes(id) ? 'is-found' : undefined}>
            {found.includes(id) ? (
              <>
                <b>{name}.</b> {say}
              </>
            ) : (
              clue
            )}
          </li>
        ))}
      </ol>
      {found.length === secrets.length && (
        <p>
          You found every one. <i>S</i> is the identity now, so it has an inverse, and you can{' '}
          <button type="button" onClick={startOver}>
            undo it all
          </button>
          .
        </p>
      )}
    </div>
  );
}
