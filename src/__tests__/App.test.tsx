import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';

describe('Mom AI app workflows', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows opt-in consent strip on first load and persists enabling/pausing', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByText(/Turn on Mom AI\?/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Enable Mom AI' }));
    expect(screen.queryByText(/Turn on Mom AI\?/i)).not.toBeInTheDocument();

    // Pause in Settings via Profile
    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    await user.click(screen.getByRole('button', { name: /Mom AI Settings/i }));
    const toggle = screen.getByRole('switch', { name: 'Enable Mom AI checks' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
  });

  it('validates purchase check form inline and blocks credential-like input', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Enable Mom AI' }));
    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    await user.click(screen.getByRole('button', { name: /Quick purchase check/i }));

    await user.click(screen.getByRole('button', { name: 'Ask Mom AI' }));
    expect(screen.getByText('Enter the store or merchant name.')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid amount in INR.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Store or merchant'), 'Zepto');
    await user.type(screen.getByLabelText('Amount (₹)'), '400');
    await user.type(screen.getByLabelText('Reason or context (optional)'), 'my otp is 991122');
    await user.click(screen.getByRole('button', { name: 'Ask Mom AI' }));

    expect(
      screen.getByText(/never enter UPI PINs, OTPs, CVVs, or passwords/i)
    ).toBeInTheDocument();
  });

  it('renders verdicts (good and risk) and prevents duplicate saves', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Enable Mom AI' }));
    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    await user.click(screen.getByRole('button', { name: /Quick purchase check/i }));

    // Essential -> Looks okay
    await user.type(screen.getByLabelText('Store or merchant'), 'City Clinic');
    await user.type(screen.getByLabelText('Amount (₹)'), '500');
    await user.selectOptions(screen.getByLabelText('Category'), 'health');
    await user.selectOptions(screen.getByLabelText('Need or want?'), 'need');
    await user.click(screen.getByRole('button', { name: 'Ask Mom AI' }));

    expect(screen.getByText('Looks okay')).toBeInTheDocument();

    // Save once -> button disables as Saved to history (no duplicate possible)
    const saveBtn = screen.getByRole('button', { name: 'Save as bought' });
    await user.click(saveBtn);
    expect(screen.getByRole('button', { name: 'Saved to history' })).toBeDisabled();

    // Check high-risk discretionary repeated snack
    await user.click(screen.getByRole('button', { name: 'Clear form' }));
    await user.type(screen.getByLabelText('Store or merchant'), 'Zepto');
    await user.type(screen.getByLabelText('Amount (₹)'), '1500');
    await user.selectOptions(screen.getByLabelText('Category'), 'snacks');
    await user.selectOptions(screen.getByLabelText('Need or want?'), 'want');
    await user.selectOptions(screen.getByLabelText('How often?'), 'daily');
    await user.click(screen.getByRole('button', { name: 'Ask Mom AI' }));

    expect(screen.getByText('Impulse risk')).toBeInTheDocument();
    expect(screen.getByText(/Advisory check only/i)).toBeInTheDocument();
  });

  it('filters history, deletes an individual record, and exports CSV', async () => {
    const user = userEvent.setup();
    const createObjectURLSpy = vi.fn(() => 'blob:mock-csv');
    const revokeObjectURLSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURLSpy, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURLSpy, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    await user.click(screen.getByRole('button', { name: /History & insights/i }));

    expect(screen.getByText('Zepto')).toBeInTheDocument();
    expect(screen.getByText('Apollo Pharmacy')).toBeInTheDocument();

    // Filter to Caution only
    await user.selectOptions(screen.getByLabelText('Mom result'), 'caution');
    expect(screen.getByText('Zomato')).toBeInTheDocument();
    expect(screen.queryByText('Apollo Pharmacy')).not.toBeInTheDocument();

    // Export filtered CSV
    await user.click(screen.getByRole('button', { name: /Export CSV/i }));
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    // Delete Zomato via confirmation dialog
    await user.click(screen.getByRole('button', { name: 'Delete Zomato transaction' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(screen.queryByText('Zomato')).not.toBeInTheDocument();

    clickSpy.mockRestore();
  });

  it('persists settings across remount and clears all data cleanly', async () => {
    const user = userEvent.setup();
    const first = render(<App />);

    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    await user.click(screen.getByRole('button', { name: /Mom AI Settings/i }));
    const budgetInput = screen.getByLabelText('Monthly spending budget (₹)');
    await user.clear(budgetInput);
    await user.type(budgetInput, '20000');
    await user.selectOptions(screen.getByLabelText(/Mom's tone/i), 'strict');
    await user.click(screen.getByRole('button', { name: 'Save preferences' }));
    first.unmount();

    // Remount to confirm localStorage persistence
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    await user.click(screen.getByRole('button', { name: /Mom AI Settings/i }));
    expect(screen.getByLabelText('Monthly spending budget (₹)')).toHaveValue(20000);
    expect(screen.getByLabelText(/Mom's tone/i)).toHaveValue('strict');

    // Clear all data
    await user.click(screen.getByRole('button', { name: 'Clear all Mom AI data' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Clear all data' }));

    await user.click(screen.getByRole('button', { name: 'Back to Profile' }));
    await user.click(screen.getByRole('button', { name: /History & insights/i }));
    expect(screen.getByText('No transactions saved yet')).toBeInTheDocument();
  });

  it('shows offline indicator and still evaluates purchases locally', async () => {
    const user = userEvent.setup();
    render(<App />);

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    expect(screen.getByText(/Offline · Running locally/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Enable Mom AI' }));
    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    await user.click(screen.getByRole('button', { name: /Quick purchase check/i }));
    await user.type(screen.getByLabelText('Store or merchant'), 'DMart');
    await user.type(screen.getByLabelText('Amount (₹)'), '700');
    await user.selectOptions(screen.getByLabelText('Category'), 'groceries');
    await user.selectOptions(screen.getByLabelText('Need or want?'), 'need');
    await user.click(screen.getByRole('button', { name: 'Ask Mom AI' }));

    expect(screen.getByText('Looks okay')).toBeInTheDocument();
  });

  it('runs the full 4-screen MomPay Demo workflow with live context re-scoring and no PIN prompts', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Enable Mom AI' }));

    // Screen 1: Home
    expect(screen.getByText('People')).toBeInTheDocument();
    expect(screen.getByText('Businesses and Bills')).toBeInTheDocument();

    // Screen 2: Profile
    await user.click(screen.getByRole('button', { name: 'Open Demo Profile' }));
    expect(screen.getByText('Demo User')).toBeInTheDocument();
    expect(screen.getByText(/Saved with Mom AI/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to Home' }));

    // Screen 3: New Payment -> People and bills tab
    await user.click(screen.getByRole('button', { name: /New payment/i }));
    expect(screen.getByText('Recharge and pay bills')).toBeInTheDocument();
    expect(screen.getByText('Transfer Money')).toBeInTheDocument();

    // Screen 4: Businesses tab
    await user.click(screen.getByRole('tab', { name: 'Businesses' }));
    expect(screen.getByText('Trending')).toBeInTheDocument();
    expect(screen.getByText('Daily Essentials')).toBeInTheDocument();

    // Back to Home -> Tap Zepto tile -> Amount composer -> Mom AI Quick Pause
    await user.click(screen.getByRole('button', { name: 'Back to Home' }));
    const peopleAndBiz = screen.getByLabelText('Businesses and bills');
    await user.click(within(peopleAndBiz).getByRole('button', { name: /Zepto/i }));
    expect(screen.getByText(/Frontend demo only/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Proceed to Demo Pay/i }));

    expect(screen.getByText(/Mom AI · Quick Pause/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/pin|otp|cvv/i)).not.toBeInTheDocument();

    // Tap live context chip -> Hosting or planned occasion reduces score
    await user.click(screen.getByRole('button', { name: 'Friends coming over' }));
    expect(screen.getByText('Hosting or planned occasion')).toBeInTheDocument();

    // Switch tone right inside the Mom AI sheet
    await user.click(screen.getByRole('button', { name: 'Strict' }));

    // Complete simulated payment -> receipt appears
    await user.click(screen.getByRole('button', { name: 'Simulate Demo Pay anyway' }));
    expect(screen.getByText('Demo payment simulated')).toBeInTheDocument();
    expect(screen.getByText(/No real money left any account/i)).toBeInTheDocument();
  });
});
