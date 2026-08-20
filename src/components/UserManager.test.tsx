// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UserManager } from './UserManager';

it('creates a staff account with the selected role', async () => {
  const createUser = vi.fn().mockResolvedValue({ id: 'u2', username: 'tech', role: 'technician' });
  render(<UserManager initialUsers={[]} createUser={createUser} />);
  const user = userEvent.setup();

  await user.type(screen.getByLabelText('New username'), 'tech');
  await user.type(screen.getByLabelText('Temporary password'), 'a secure temporary password');
  await user.selectOptions(screen.getByLabelText('Role'), 'technician');
  await user.click(screen.getByRole('button', { name: 'Create staff account' }));

  expect(createUser).toHaveBeenCalledWith('tech', 'a secure temporary password', 'technician');
});
