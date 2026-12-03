import { render, screen, userEvent } from '@testing-library/react-native';
import { useState, type ReactNode } from 'react';

import type { LocalDate, Weekday } from '@/domain/date/localDate';
import { I18nProvider } from '@/i18n/I18nProvider';
import { ThemeProvider } from '@/theme/ThemeProvider';

import { MonthCalendar } from '../MonthCalendar';
import { ProgressBar } from '../ProgressBar';
import { SegmentedControl } from '../SegmentedControl';
import { Stepper } from '../Stepper';
import { TextField } from '../TextField';
import { WeekdayPicker } from '../WeekdayPicker';

const wrapper = ({ children }: { children: ReactNode }) => (
  <ThemeProvider scheme="dark">
    <I18nProvider locale="en">{children}</I18nProvider>
  </ThemeProvider>
);

describe('SegmentedControl', () => {
  it('marks the selected segment and reports changes', async () => {
    const user = userEvent.setup();
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        label="Theme"
        segments={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
        value="a"
        onChange={onChange}
      />,
      { wrapper },
    );
    expect(screen.getByRole('radio', { name: 'A' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'B' })).not.toBeChecked();
    await user.press(screen.getByRole('radio', { name: 'B' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('Stepper', () => {
  function Harness() {
    const [v, setV] = useState(2);
    return (
      <Stepper label="Times" value={v} min={1} max={3} onChange={setV} decreaseLabel="Less" increaseLabel="More" />
    );
  }

  it('clamps to min and max', async () => {
    const user = userEvent.setup();
    await render(<Harness />, { wrapper });
    await user.press(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByText('3')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'More' })).toBeDisabled();
    await user.press(screen.getByRole('button', { name: 'Less' }));
    await user.press(screen.getByRole('button', { name: 'Less' }));
    expect(screen.getByText('1')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Less' })).toBeDisabled();
  });
});

describe('WeekdayPicker', () => {
  function Harness({ weekStart }: { weekStart: Weekday }) {
    const [days, setDays] = useState<Weekday[]>([1]);
    return <WeekdayPicker label="Days" value={days} weekStart={weekStart} onChange={setDays} />;
  }

  it('orders days by week start and toggles them', async () => {
    const user = userEvent.setup();
    await render(<Harness weekStart={7} />, { wrapper });
    const names = screen.getAllByRole('checkbox').map((el) => el.props['aria-label'] ?? el.props.accessibilityLabel);
    expect(names).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    await user.press(screen.getByRole('checkbox', { name: 'Mon' }));
    expect(screen.getByRole('checkbox', { name: 'Mon' })).not.toBeChecked();
    await user.press(screen.getByRole('checkbox', { name: 'Sat' }));
    expect(screen.getByRole('checkbox', { name: 'Sat' })).toBeChecked();
  });
});

describe('TextField', () => {
  it('shows the hint, or the error as an alert', async () => {
    const { rerender } = await render(<TextField label="Name" hint="Short name" value="" onChangeText={() => {}} />, {
      wrapper,
    });
    expect(screen.getByText('Short name')).toBeOnTheScreen();
    await rerender(<TextField label="Name" hint="Short name" error="Required" value="" onChangeText={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
    expect(screen.queryByText('Short name')).not.toBeOnTheScreen();
  });
});

describe('ProgressBar', () => {
  it('exposes a clamped percentage', async () => {
    await render(<ProgressBar value={1.4} label="Progress" />, { wrapper });
    expect(screen.getByRole('progressbar', { name: 'Progress' })).toHaveAccessibilityValue({
      now: 100,
      min: 0,
      max: 100,
    });
  });
});

describe('MonthCalendar', () => {
  it('renders the month grid with done days and reports presses', async () => {
    const user = userEvent.setup();
    const onPressDay = jest.fn();
    const onChangeMonth = jest.fn();
    await render(
      <MonthCalendar
        year={2026}
        month={2}
        weekStart={1}
        today={'2026-03-10' as LocalDate}
        done={new Set(['2026-02-14' as LocalDate])}
        color="#00f"
        isScheduled={() => true}
        onPressDay={onPressDay}
        onChangeMonth={onChangeMonth}
      />,
      { wrapper },
    );
    expect(screen.getByRole('heading', { name: 'February 2026' })).toBeOnTheScreen();
    expect(screen.getAllByRole('checkbox')).toHaveLength(28);
    expect(screen.getByRole('checkbox', { name: 'Feb 14, 2026, done' })).toBeChecked();
    await user.press(screen.getByRole('checkbox', { name: 'Feb 3, 2026, not done' }));
    expect(onPressDay).toHaveBeenCalledWith('2026-02-03');
    await user.press(screen.getByRole('button', { name: 'Next month' }));
    expect(onChangeMonth).toHaveBeenCalledWith(1);
  });
});
