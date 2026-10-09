import {
  constructedRequest,
  makeRequest,
  defaultRequest,
  makeSourceRequest
} from './package-declarations/declaration-emit';
import type {} from 'go-logs/index';

// This program consumes emitted declarations without the producer's source.
declare module 'go-logs/index' {
  interface ConstructedLogRequest<Message, Params, Data> {
    downstreamTag?: string;
  }
}
constructedRequest.downstreamTag = 'constructor';
makeRequest().downstreamTag = 'factory';
defaultRequest.downstreamTag = 'default factory';
makeSourceRequest().downstreamTag = 'focused factory';
// @ts-expect-error Downstream augmentation must not make core fields writable.
defaultRequest.params = [];
