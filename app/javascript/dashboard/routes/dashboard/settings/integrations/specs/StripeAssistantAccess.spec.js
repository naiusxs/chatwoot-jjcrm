import { mount, flushPromises } from '@vue/test-utils';
import StripeAssistantAccess from '../StripeAssistantAccess.vue';
import CaptainStripeSettingsAPI from 'dashboard/api/captain/stripeSettings';

const mocks = vi.hoisted(() => ({
  alert: vi.fn(),
  openDialog: vi.fn(),
}));

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: key => key }),
}));

vi.mock('dashboard/composables', () => ({
  useAlert: mocks.alert,
}));

vi.mock('dashboard/api/captain/stripeSettings', () => ({
  default: { updateAssistant: vi.fn() },
}));

const limits = {
  max_amounts: { usd: 2000 },
  max_payment_age_days: 7,
  max_refunds: 1,
  refund_period_days: 30,
};

const assistants = [
  {
    id: 7,
    name: 'Billing bot',
    inboxes: [{ id: 1, name: 'Website' }],
    access: 'default',
    refund_limits: null,
  },
  {
    id: 8,
    name: 'Sales bot',
    inboxes: [],
    access: 'custom',
    refund_limits: limits,
  },
];

describe('StripeAssistantAccess', () => {
  let wrapper;

  const mountComponent = () => {
    wrapper = mount(StripeAssistantAccess, {
      props: { assistants, defaultRefundLimits: null },
      global: {
        stubs: {
          StripeRefundLimitsDialog: {
            props: ['title'],
            emits: ['save', 'close'],
            template: '<div data-test="limits-dialog">{{ title }}</div>',
            methods: { open: mocks.openDialog, close: vi.fn() },
          },
        },
      },
    });
  };

  afterEach(() => {
    wrapper?.unmount();
    vi.clearAllMocks();
  });

  it('shows each assistant with its inboxes and its saved choice', () => {
    mountComponent();

    expect(wrapper.text()).toContain('Billing bot');
    expect(wrapper.text()).toContain('Website');
    expect(wrapper.text()).toContain(
      'STRIPE_INTEGRATION.CAPTAIN.ASSISTANTS.NO_INBOXES'
    );
    expect(
      wrapper.findAll('select').map(select => select.element.value)
    ).toEqual(['default', 'custom']);
    expect(wrapper.findAll('button')).toHaveLength(1);
  });

  it('saves a choice that needs no limits right away', async () => {
    CaptainStripeSettingsAPI.updateAssistant.mockResolvedValue({ data: {} });
    mountComponent();

    await wrapper.findAll('select')[0].setValue('billing_only');
    await flushPromises();

    expect(CaptainStripeSettingsAPI.updateAssistant).toHaveBeenCalledWith(7, {
      access: 'billing_only',
      refund_limits: undefined,
    });
    expect(wrapper.emitted('saved')).toHaveLength(1);
  });

  it('opens no dialog when custom limits is chosen, and shows a button that opens it for that assistant', async () => {
    mountComponent();

    await wrapper.findAll('select')[0].setValue('custom');
    await flushPromises();

    expect(mocks.openDialog).not.toHaveBeenCalled();
    expect(CaptainStripeSettingsAPI.updateAssistant).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(
      'STRIPE_INTEGRATION.CAPTAIN.ASSISTANTS.SUMMARY.CUSTOM_PENDING'
    );

    const [setLimits, editLimits] = wrapper.findAll('button');
    expect(setLimits.text()).toContain(
      'STRIPE_INTEGRATION.CAPTAIN.ASSISTANTS.SET_LIMITS'
    );
    await setLimits.trigger('click');
    expect(mocks.openDialog).toHaveBeenLastCalledWith(null);
    expect(wrapper.get('[data-test="limits-dialog"]').text()).toBe(
      'STRIPE_INTEGRATION.CAPTAIN.ASSISTANTS.LIMITS_TITLE'
    );

    await editLimits.trigger('click');
    expect(mocks.openDialog).toHaveBeenLastCalledWith(limits);
  });

  it('puts only the edited row back on its saved choice when the dialog closes, without drawing the rows again', async () => {
    mountComponent();
    const selects = wrapper.findAll('select');
    await selects[0].setValue('custom');
    await wrapper.findAll('button')[0].trigger('click');

    wrapper.findComponent('[data-test="limits-dialog"]').vm.$emit('close');
    await flushPromises();

    expect(wrapper.findAll('select')[0].element).toBe(selects[0].element);
    expect(selects[0].element.value).toBe('default');
    expect(selects[1].element.value).toBe('custom');
    expect(wrapper.findAll('button')).toHaveLength(1);
  });

  it('puts the row back on its saved choice when a save fails', async () => {
    CaptainStripeSettingsAPI.updateAssistant.mockRejectedValue(new Error());
    mountComponent();
    const select = wrapper.findAll('select')[0];

    await select.setValue('none');
    await flushPromises();

    expect(wrapper.findAll('select')[0].element).toBe(select.element);
    expect(select.element.value).toBe('default');
  });
});
