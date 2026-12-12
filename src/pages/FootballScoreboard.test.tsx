// @vitest-environment jsdom
import { render, screen, fireEvent, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import FootballScoreboard from './FootballScoreboard';
import type { Match } from './footballTeams';

it('keeps entered and saved goals with the same team', () => {
  const match = {
    home_team: 'الف',
    away_team: 'ب',
    home_badge: null,
    away_badge: null,
    status: 'open',
  } as Match;
  const view = render(
    <>
      <FootballScoreboard match={match} form="p" />
      <form id="p" aria-label="پیش‌بینی" />
    </>,
  );
  fireEvent.change(screen.getByLabelText('تعداد گل الف'), { target: { value: '۳' } });
  fireEvent.click(screen.getByRole('button', { name: 'افزودن گل ب' }));
  const data = new FormData(screen.getByRole('form') as HTMLFormElement);
  expect([data.get('home'), data.get('away')]).toEqual(['3', '1']);
  view.rerender(<FootballScoreboard match={match} prediction="3-1" />);
  for (const [name, score] of [
    ['الف', '۳'],
    ['ب', '۱'],
  ]) {
    const column = screen.getByText(name).parentElement?.parentElement;
    if (!column) throw new Error('Missing team column');
    expect(within(column).getByText(score)).toBeTruthy();
  }
});
