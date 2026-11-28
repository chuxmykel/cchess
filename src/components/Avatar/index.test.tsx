import { render } from '@testing-library/react-native';

import Avatar from '.';

describe('Avatar', () => {
  it('renders an image when imageUri is given', async () => {
    const screen = await render(
      <Avatar imageUri="https://example.com/a.png" name="Ada Lovelace" />,
    );

    const image = screen.getByTestId('avatar-image');
    expect(image.props.source).toEqual({ uri: 'https://example.com/a.png' });
  });

  it("shows initials from first and last name when there's no image", async () => {
    const screen = await render(<Avatar name="Ada Lovelace" />);

    expect(screen.getByText('AL')).toBeTruthy();
  });

  it('uses only the first initial for a single-word name', async () => {
    const screen = await render(<Avatar name="Ada" />);

    expect(screen.getByText('A')).toBeTruthy();
  });

  it('fills the placeholder with the given color', async () => {
    const screen = await render(<Avatar name="Ada" color="#3b82f6" />);

    expect(screen.getByTestId('avatar-placeholder')).toHaveStyle({
      backgroundColor: '#3b82f6',
    });
  });

  it("falls back to a guest icon when there's neither an image nor a name", async () => {
    const screen = await render(<Avatar />);

    expect(screen.getByTestId('avatar-guest-icon')).toBeTruthy();
  });

  it('rounds into a circle, or just its corners when square', async () => {
    const circle = await render(<Avatar name="Ada" size={40} />);
    expect(circle.getByTestId('avatar-placeholder')).toHaveStyle({
      borderRadius: 20,
    });

    const square = await render(<Avatar name="Ada" size={40} square />);
    expect(square.getByTestId('avatar-placeholder')).toHaveStyle({
      borderRadius: 6,
    });
  });

  it("writes the initials in what reads on the player's color", async () => {
    const dark = await render(<Avatar name="Ann" color="#3A3A3A" />);
    expect(dark.getByText('A')).toHaveStyle({ color: '#ffffff' });

    const light = await render(<Avatar name="Bea" color="#F5A623" />);
    expect(light.getByText('B')).toHaveStyle({ color: '#1a1a1a' });
  });

  it('lifts the initials when asked', async () => {
    const screen = await render(<Avatar name="Ada" raiseInitials={6} />);

    expect(screen.getByText('A')).toHaveStyle({
      transform: [{ translateY: -6 }],
    });
  });
});
