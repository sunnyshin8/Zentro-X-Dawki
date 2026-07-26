/**
 * The former implementation asked a general-purpose model to select medicines and generate doses.
 * That is outside Dawki's MVP boundary. This compatibility function now fails closed while callers
 * migrate to the approval-gated medication knowledge workflow.
 */
export const getHealthAssistantResponse = async (prompt: string): Promise<string> => {
  void prompt;
  return (
    'Dawki cannot recommend a medicine or dose. Medication information is unavailable until ' +
    'clinically reviewed knowledge has been approved and published.'
  );
};
