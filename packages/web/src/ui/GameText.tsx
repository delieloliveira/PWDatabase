import { parseGameText } from '../game/gameText';

/**
 * Texto do jogo (descrições) com as cores e quebras de linha do cliente, num fundo escuro como o tooltip do
 * jogo, porque as cores foram escolhidas para ele.
 */
export function GameText({ text, label }: { text: string; label: string }) {
  const lines = parseGameText(text);
  return (
    <div role="group" aria-label={label} className="game-text">
      {lines.map((line, index) => (
        <div key={index} className="game-text-line">
          {line.map((segment, i) => (
            <span key={i} style={segment.color ? { color: segment.color } : undefined}>
              {segment.text}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
