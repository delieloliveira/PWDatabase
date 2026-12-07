import { render, screen } from '@testing-library/react';
import { ItemIcon } from '../src/ui/ItemIcon';

test('ItemIcon', () => {
  render(<ItemIcon dataset="pw155" icon={42} alt="Espada" />);
  expect(screen.getByAltText('Espada')).toHaveAttribute('src', '/icons/pw155/42.png');
  expect(screen.getByAltText('Espada')).toHaveAttribute('loading', 'lazy');
});

test('ItemIcon -1 é vazio', () => {
  const { container } = render(<ItemIcon dataset="pw155" icon={-1} alt="Espada" />);
  expect(container.querySelector('.item-icon-empty')).not.toBeNull();
  expect(container.querySelector('img')).toBeNull();
});
