import { LogRequest } from '../../index';

// Consumers can add their own mutable annotations to the exported interface.
declare module '../../index' {
  interface ConstructedLogRequest<Message, Params, Data> {
    applicationTag?: string;
  }
}
const constructed = new LogRequest({ level: 'info', params: [1] });
const made = LogRequest({ level: 'info', params: [1] });

constructed.applicationTag = 'constructed';
made.applicationTag = 'factory';
// @ts-expect-error A structural view must retain existing readonly core fields.
made.params = [];
export const augmentedRequest = made;
