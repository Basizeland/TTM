// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginScreen } from './LoginScreen';

describe('LoginScreen', () => {
  it('submits staff credentials through the supplied login action', async () => {
    const login = vi.fn().mockResolvedValue(undefined);
    render(<LoginScreen login={login} />);
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('Username'), 'quentin');
    await user.type(screen.getByLabelText('Password'), 'long secure password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(login).toHaveBeenCalledWith('quentin', 'long secure password');
  });
});
