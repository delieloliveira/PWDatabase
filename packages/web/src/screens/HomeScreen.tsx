import { useRouteContext } from '@tanstack/react-router';

export function HomeScreen() {
  const { dataset } = useRouteContext({ from: '/{-$lang}/$version' });
  return <h1>{dataset.title}</h1>;
}
