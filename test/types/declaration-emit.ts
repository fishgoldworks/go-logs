import Logs, { LogRequest } from '../../index';
import RequestSubpath = require('../../src/LogRequest');

// Inferred exports must remain nameable when downstream libraries emit declarations.
export const constructedRequest = new LogRequest({ level: 'info', message: 'ready', params: [1] });
export function makeRequest() {
  return LogRequest({ message: 'ready' });
}

export const defaultRequest = Logs.LogRequest({ level: 'info', message: 'ready', params: [1] });
export function constructDefaultRequest() {
  return new Logs.LogRequest({ message: 'ready' });
}

export const sourceRequest = new RequestSubpath({ level: 'info', message: 'ready', params: [1] });
export function makeSourceRequest() {
  return RequestSubpath({ message: 'ready' });
}
