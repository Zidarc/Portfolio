import { memo, useEffect, useState } from 'react';
import { hush, secrets, startOver, useSecrets } from './secrets.ts';
import { Shower } from './Shower.tsx';
import './Secrets.css';

/** How long the note about a find stays up, in ms. */
const NOTE_MS = 9000;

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
            <span>{secret.say}</span>
            <small>
              secret {found.length} of {secrets.length}
              {all ? '. The determinant is 1!' : ''}
            </small>
          </button>
        )}
      </div>
      {party && <Shower many={150} onDone={() => setParty(false)} />}
    </>
  );
});

/** The matrix of finds, and a clue to each one that's missing. */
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
      <div className="secrets__words">
        <p>
          The garden and its paper hide {n} secrets, and each one you find puts a 1 on the diagonal of this matrix.
          Its determinant is all of the diagonal multiplied together, so a single 0 keeps it at 0.
        </p>
        <p className="secrets__score">
          rank {found.length} · determinant {all ? 1 : 0}
        </p>
        {all ? (
          <p>
            You found every one. S is the identity now, so it has an inverse, and you can{' '}
            <button type="button" onClick={startOver}>
              undo it all
            </button>
            .
          </p>
        ) : (
          <p>Everything can be found with one finger.</p>
        )}
        <details>
          <summary>{all ? 'What they were' : 'Give me the clues'}</summary>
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
        </details>
      </div>
    </div>
  );
});
