import { render } from '@testing-library/react-native';

import PgnClocks from '.';

describe('PgnClocks', () => {
  it("shows each side's time by its name, a dash for one with none", async () => {
    const screen = await render(
      <PgnClocks
        clocks={{ w: 3_725_000, b: null }}
        names={{ w: 'Gukesh D', b: 'Black' }}
      />,
    );

    expect(screen.getByTestId('pgn-clock-w')).toHaveTextContent(
      'Gukesh D 1:02:05',
    );
    expect(screen.getByTestId('pgn-clock-b')).toHaveTextContent('Black -');
  });
});
