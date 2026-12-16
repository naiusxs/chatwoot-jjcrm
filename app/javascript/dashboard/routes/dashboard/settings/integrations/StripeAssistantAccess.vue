<script setup>
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAlert } from 'dashboard/composables';
import CaptainStripeSettingsAPI from 'dashboard/api/captain/stripeSettings';
import StripeAssistantAccessRow from './StripeAssistantAccessRow.vue';
import StripeRefundLimitsDialog from './StripeRefundLimitsDialog.vue';

const props = defineProps({
  assistants: { type: Array, required: true },
  defaultRefundLimits: { type: Object, default: null },
});

const emit = defineEmits(['saved']);

const CUSTOM_ACCESS = 'custom';

const { t } = useI18n();

const limitsDialogRef = ref(null);
const isSaving = ref(false);
const editingAssistantId = ref(null);
const rowRefs = {};

const limitsTitle = computed(() => {
  const assistant = props.assistants.find(
    ({ id }) => id === editingAssistantId.value
  );
  return assistant
    ? t('STRIPE_INTEGRATION.CAPTAIN.ASSISTANTS.LIMITS_TITLE', {
        name: assistant.name,
      })
    : '';
});

const setRowRef = (assistantId, row) => {
  if (row) rowRefs[assistantId] = row;
  else delete rowRefs[assistantId];
};

// A select keeps the option the admin picked even when nothing was saved, so
// that one row goes back to its saved value after a cancel or an error.
const resetRow = async assistantId => {
  await nextTick();
  rowRefs[assistantId]?.reset();
};

const save = async (assistantId, access, limits) => {
  isSaving.value = true;
  try {
    const { data } = await CaptainStripeSettingsAPI.updateAssistant(
      assistantId,
      { access, refund_limits: limits }
    );
    emit('saved', data);
    useAlert(t('STRIPE_INTEGRATION.CAPTAIN.API.SUCCESS'));
    return true;
  } catch {
    useAlert(t('STRIPE_INTEGRATION.CAPTAIN.API.ERROR'));
    return false;
  } finally {
    isSaving.value = false;
  }
};

const editLimits = assistant => {
  editingAssistantId.value = assistant.id;
  limitsDialogRef.value.open(
    assistant.refund_limits || props.defaultRefundLimits
  );
};

const changeAccess = async (assistant, access) => {
  const isSaved = await save(assistant.id, access);
  if (!isSaved) resetRow(assistant.id);
};

const saveLimits = async limits => {
  const isSaved = await save(editingAssistantId.value, CUSTOM_ACCESS, limits);
  if (isSaved) limitsDialogRef.value.close();
};

const resetEditedRow = () => resetRow(editingAssistantId.value);
</script>

<template>
  <div
    class="flex flex-col w-full outline-1 outline outline-n-container rounded-xl bg-n-solid-2 divide-y divide-n-weak"
  >
    <div class="flex flex-col gap-2 items-start px-5 py-4">
      <h3 class="text-heading-2 text-n-slate-12">
        {{ t('STRIPE_INTEGRATION.CAPTAIN.ASSISTANTS.TITLE') }}
      </h3>
      <p class="mb-0 text-body-para text-n-slate-11">
        {{ t('STRIPE_INTEGRATION.CAPTAIN.ASSISTANTS.NOTE') }}
      </p>
    </div>

    <StripeAssistantAccessRow
      v-for="assistant in assistants"
      :key="assistant.id"
      :ref="row => setRowRef(assistant.id, row)"
      :assistant="assistant"
      :has-default-refunds="!!defaultRefundLimits"
      :disabled="isSaving"
      @change="changeAccess(assistant, $event)"
      @edit-limits="editLimits(assistant)"
    />

    <StripeRefundLimitsDialog
      ref="limitsDialogRef"
      :is-saving="isSaving"
      :title="limitsTitle"
      @save="saveLimits"
      @close="resetEditedRow"
    />
  </div>
</template>
