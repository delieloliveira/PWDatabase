/**
 * Cor do nome do Item no jogo, pelo índice do item_color.txt. A tabela é a do pwAdmin original (classes
 * item_color0 a item_color9); 0 e 5 são brancos, 1 o azul dos itens mágicos, 2 o dourado, 3 o roxo,
 * 4 o laranja, 6 o cinza, 7 o verde-água 8 o verde e 9 o vermelho (que existe no CSS do site PHP).
 */
const ITEM_NAME_COLORS: Record<number, string> = {
  0: '#ffffff',
  1: '#8080ff',
  2: '#ffdc50',
  3: '#aa32ff',
  4: '#ff6000',
  5: '#ffffff',
  6: '#b0b0b0',
  7: '#00ffae',
  8: '#6cfb4b',
  9: '#ff0000',
};

/** Cor CSS do índice; undefined sem índice ou com um índice que o jogo não tem (fica a cor padrão). */
export function itemNameColor(index: number | undefined): string | undefined {
  return index === undefined ? undefined : ITEM_NAME_COLORS[index];
}
