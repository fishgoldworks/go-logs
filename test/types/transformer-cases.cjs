'use strict';

// Source bodies renamed; historical scenario IDs remain stable for comparison.
module.exports = [
  ['identity-transform', true, 'const t:LogTransformer=r=>r;'],
  [
    'raw-contexts',
    true,
    "interface Checkout {id:string} const context:Checkout={id:'42'};\nconst a:LogTransformer=r=>({...r,context:null}); const b:LogTransformer=r=>({...r,context:undefined});\nconst c:LogTransformer=r=>({...r,context}); const d:LogTransformer=r=>({...r,context:{}});"
  ],
  [
    'projectable-names',
    true,
    "const a:LogTransformer=r=>({...r,loggerName:undefined});\nconst b:LogTransformer=r=>({...r,loggerName:null}); const c:LogTransformer=r=>({...r,loggerName:''});\nconst d:LogTransformer=r=>({...r,loggerName:'public'});"
  ],
  ['partial-transform', false, "const t:LogTransformer=r=>({message:'x'});"],
  ['bad-transform-level', false, 'const t:LogTransformer=r=>({...r,level:42});'],
  ['bad-transform-params', false, "const t:LogTransformer=r=>({...r,params:'bad'});"],
  ['bad-transform-name', false, 'const t:LogTransformer=r=>({...r,loggerName:42});'],
  ['async-transform', false, 'const t:LogTransformer=async r=>r;'],
  ['unsafe-payload', false, 'const t:LogTransformer=r=>({...r,message:r.message.nonexistent});'],
  ['inline-output', true, 'const h=createOutputHandler(r=>String(r.message),{consume:text=>{text.toUpperCase();}});'],
  [
    'writer-first',
    true,
    'const h=createOutputHandler(r=>String(r.message),{\nconsume:text=>{text.toUpperCase();},filter:r=>r.level===LogLevel.ERROR});'
  ],
  [
    'writer-last',
    true,
    'const h=createOutputHandler(r=>String(r.message),{\nfilter:r=>r.level===LogLevel.ERROR,consume:text=>{text.toUpperCase();}});'
  ],
  ['wrong-writer', false, "createOutputHandler(r=>'text',{consume:(value:number)=>{}});"],
  ['wrong-inline-operation', false, "createOutputHandler(r=>'text',{consume:value=>{value.toFixed();}});"],
  [
    'reused-options',
    true,
    "const options:OutputHandlerOptions<string>={consume:text=>{text.toUpperCase();}};\ncreateOutputHandler(r=>'text',options);"
  ],
  [
    'reused-options-mismatch',
    false,
    "const options:OutputHandlerOptions<number>={consume:value=>{value.toFixed();}};\ncreateOutputHandler(r=>'text',options);"
  ],
  [
    'explicit-output-union',
    true,
    "const f:LogOutputFormatter<string|number>=r=>r.level===LogLevel.ERROR?'bad':42;\ncreateOutputHandler(f,{consume:value=>{if(typeof value==='string')value.toUpperCase();else value.toFixed();}});"
  ],
  [
    'union-writer-narrow',
    false,
    "const f:LogOutputFormatter<string|number>=r=>r.level===LogLevel.ERROR?'bad':42;\ncreateOutputHandler(f,{consume:(value:string)=>{}});"
  ],
  [
    'structured-output',
    true,
    'createOutputHandler(r=>({message:r.message,level:r.level}),{\nconsume:value=>{const x:LogLevel=value.level;const y:unknown=value.message;}});'
  ],
  [
    'falsy-output-union',
    true,
    "const f:LogOutputFormatter<false|0|''|null|undefined>=r=>false;\ncreateOutputHandler(f,{consume:value=>{const x:false|0|''|null|undefined=value;}});"
  ],
  ['array-output', true, 'createOutputHandler(r=>[r.message],{consume:value=>{const x:unknown[]=value;}});'],
  [
    'receiver-free',
    true,
    "const f=(r:LoggingRequest)=>'text';const w=(text:string)=>{};\nconst h=createOutputHandler(f,{consume:w});h(request);const assign:LogHandler=h;"
  ],
  [
    'bound-callback',
    true,
    "const f=function(this:{prefix:string},r:LoggingRequest){return this.prefix;}.bind({prefix:'x'});\nconst h=createOutputHandler(f,{consume:(text:string)=>{}});h(request);"
  ],
  [
    'void-callback',
    true,
    "const f:LogOutputFormatter<string,void>=function(r){return 'text';};\nconst w:LogConsumer<string,void>=function(text){};createOutputHandler(f,{consume:w})(request);"
  ],
  [
    'inline-logger-context',
    true,
    'const h=createOutputHandler(function(r){return this.getName()+String(r.message);},{\nconsume:function(text,r){const l:Logger=this;const s:string=text;},\nfilter:function(r){return this.isLevelEnabled(r.level);},transformers:[function(r){this.getName();return r;}]});\nh.call(logger,request);'
  ],
  ['inline-receiver-required', false, "createOutputHandler(r=>'text',{consume:text=>{}})(request);"],
  [
    'custom-receiver',
    true,
    "interface Sink {prefix:string} const sink:Sink={prefix:'x'};\nconst f:LogOutputFormatter<string,Sink>=function(r){return this.prefix;};\nconst w:LogConsumer<string,Sink>=function(text){};\ncreateOutputHandler(f,{consume:w}).call(sink,request);"
  ],
  [
    'custom-receiver-required',
    false,
    'interface Sink {prefix:string}\nconst f:LogOutputFormatter<string,Sink>=function(r){return this.prefix;};\nconst w:LogConsumer<string,Sink>=function(text){};createOutputHandler(f,{consume:w})(request);'
  ],
  [
    'custom-receiver-wrong',
    false,
    'interface Sink {prefix:string}\nconst f:LogOutputFormatter<string,Sink>=function(r){return this.prefix;};\nconst w:LogConsumer<string,Sink>=function(text){};createOutputHandler(f,{consume:w}).call({},request);'
  ],
  [
    'transform-receiver',
    true,
    "interface Sink {prefix:string} const sink:Sink={prefix:'x'};\nconst t:LogTransformer<Sink>=function(r){return {...r,message:this.prefix};};\nconst f=(r:LoggingRequest)=>'text';const w=(text:string)=>{};\ncreateOutputHandler(f,{transformers:[t],consume:w}).call(sink,request);"
  ],
  [
    'transform-receiver-required',
    false,
    "interface Sink {prefix:string}\nconst t:LogTransformer<Sink>=function(r){return {...r,message:this.prefix};};\ncreateOutputHandler((r:LoggingRequest)=>'text',{transformers:[t],consume:(text:string)=>{}})(request);"
  ],
  [
    'optional-transform-receiver',
    false,
    "interface Sink {prefix:string}\ndeclare const transformers:readonly LogTransformer<Sink>[]|undefined;\ncreateOutputHandler((r:LoggingRequest)=>'text',{transformers,consume:(text:string)=>{}})(request);"
  ],
  [
    'union-transform-receiver',
    false,
    "interface Sink {prefix:string}\ndeclare const transformers:readonly LogTransformer<Sink>[]|readonly LogTransformer<void>[];\ncreateOutputHandler((r:LoggingRequest)=>'text',{transformers,consume:(text:string)=>{}})(request);"
  ],
  [
    'optional-filter-receiver',
    false,
    "interface Sink {prefix:string}\ndeclare const filter:LogFilter<Sink>|undefined;\ncreateOutputHandler((r:LoggingRequest)=>'text',{filter,consume:(text:string)=>{}})(request);"
  ],
  [
    'empty-local-options',
    true,
    "const f=(r:LoggingRequest)=>'text';const w=(text:string)=>{};\ncreateOutputHandler(f,{transformers:null,filter:null,consume:w})(request);"
  ],
  [
    'readonly-local-array',
    true,
    "const t=(r:LoggingRequest)=>r;const transformers:readonly typeof t[]=[t];\ncreateOutputHandler((r:LoggingRequest)=>'text',{transformers,consume:(text:string)=>{}})(request);"
  ],
  [
    'widened-void-limitation',
    true,
    "const w:LogConsumer<string>=async function(text){};\ncreateOutputHandler(r=>'text',{consume:w});"
  ],
  ['ordinary-writer-return', true, "createOutputHandler(r=>'text',{consume:text=>42});"],
  ['missing-writer', false, "createOutputHandler(r=>'text',{});"],
  ['bad-local-filter', false, "createOutputHandler(r=>'text',{filter:r=>'truthy',consume:text=>{}});"],
  ['bad-local-level', false, "createOutputHandler(r=>'text',{level:true,consume:text=>{}});"],
  [
    'exact-output-and-record-types',
    true,
    "type Equal<A,B>=(<T>()=>T extends A?1:2) extends (<T>()=>T extends B?1:2)?true:false;\ncreateOutputHandler(r=>{const input:Equal<typeof r,LoggingRequest>=true;return 'text';},{consume:(text,r)=>{\nconst output:Equal<typeof text,string>=true;const record:Equal<typeof r,LoggingRequest>=true;}});"
  ],
  [
    'unknown-output-needs-narrowing',
    false,
    'const f:LogOutputFormatter<unknown>=r=>r.message;\ncreateOutputHandler(f,{consume:value=>{value.toUpperCase();}});'
  ],
  [
    'incompatible-receiver-call',
    false,
    "interface A {a:string} interface B {b:number}\nconst f:LogOutputFormatter<string,A>=function(r){return this.a;};const w:LogConsumer<string,B>=function(text){};\ncreateOutputHandler(f,{consume:w}).call({a:'x'},request);"
  ],
  [
    'combined-receiver-call',
    true,
    "interface A {a:string} interface B {b:number}\nconst f:LogOutputFormatter<string,A>=function(r){return this.a;};const w:LogConsumer<string,B>=function(text){};\ncreateOutputHandler(f,{consume:w}).call({a:'x',b:1},request);"
  ],
  [
    'metadata-identity-runtime-limitation',
    true,
    'const t:LogTransformer=r=>({...r,timestamp:r.timestamp+1,level:new LogLevel(42)});'
  ],
  ['plain-context-runtime-limitation', true, 'const t:LogTransformer=r=>({...r,context:new Date()});'],
  [
    'combined-public-api-composition',
    true,
    "import memoryEntry from 'go-logs/createMemoryHandler';\ninterface DomainContext {requestId:string} const context:DomainContext={requestId:'42'};\nconst project:LogTransformer=r=>({...r,params:[{safe:true}],context,loggerName:'public'});\nconst history=memoryEntry({capacity:3});\nconst destination=createOutputHandler(function(r){this.getName();return {message:r.message,context:r.context};},{\ntransformers:[project],consume:function(value,r){const msg:unknown=value.message;const record:LoggingRequest=r;this.getName();}});\nconst child=new Logger({handlers:[destination,history]}).withContext(context);\nconst accepted:boolean=child.logLazy(LogLevel.INFO,function(){return {message:'event',params:[{private:true}]};});"
  ],
  ['normalized-context-stays-strong', false, 'const normalized:LoggingRequest={...request,context:null};'],
  [
    'union-options-receiver-required',
    false,
    "declare const options:OutputHandlerOptions<string,void>|OutputHandlerOptions<string,Logger>;\ncreateOutputHandler((r:LoggingRequest)=>'text',options)(request);"
  ],
  [
    'union-options-receiver-supplied',
    true,
    "declare const options:OutputHandlerOptions<string,void>|OutputHandlerOptions<string,Logger>;\ncreateOutputHandler((r:LoggingRequest)=>'text',options).call(logger,request);"
  ],
  ['method-writer-mismatch', false, "const options={consume(value:number){}};createOutputHandler(r=>'text',options);"],
  [
    'variadic-writer-callshape-limitation',
    true,
    "const consume=(...args:unknown[])=>{};\ncreateOutputHandler((r:LoggingRequest)=>'text',{consume});"
  ],
  [
    'nested-promise-is-data',
    true,
    'createOutputHandler(r=>({pending:Promise.resolve(42)}),{consume:value=>{const p:Promise<number>=value.pending;}});'
  ],
  [
    'generic-forwarding',
    true,
    'function wrap<Output>(f:LogOutputFormatter<Output>,o:OutputHandlerOptions<Output>){return createOutputHandler(f,o);}'
  ],
  [
    'generic-string-forwarding',
    true,
    'function wrap<Output extends string>(f:LogOutputFormatter<Output>,o:OutputHandlerOptions<Output>){return createOutputHandler(f,o);}'
  ],
  [
    'generic-receiver-forwarding',
    true,
    'function wrap<Output,Receiver>(f:LogOutputFormatter<Output,Receiver>,o:OutputHandlerOptions<Output,Receiver>){return createOutputHandler(f,o);}'
  ],
  [
    'generic-captured-forwarding',
    true,
    'function wrap<F extends LogOutputFormatter<string>,O extends OutputHandlerOptions<string>>(f:F,o:O){return createOutputHandler(f,o);}'
  ],
  [
    'generic-return',
    true,
    'function wrap<O>(f:LogOutputFormatter<O>,o:OutputHandlerOptions<O>):LogHandler{return createOutputHandler(f,o);}'
  ],
  [
    'generic-string-return',
    true,
    'function wrap<O extends string>(f:LogOutputFormatter<O>,o:OutputHandlerOptions<O>):LogHandler{return createOutputHandler(f,o);}'
  ],
  [
    'generic-receiver-return',
    true,
    'function wrap<O,R>(f:LogOutputFormatter<O,R>,o:OutputHandlerOptions<O,R>):LogHandler<R>{return createOutputHandler(f,o);}'
  ],
  [
    'generic-void-receiver',
    true,
    "function wrap<O>(f:LogOutputFormatter<O,void>,o:OutputHandlerOptions<O,void>):LogHandler<unknown>{return createOutputHandler(f,o);}\nconst h=wrap((r:LoggingRequest)=>'x',{consume:(text:string)=>{}});h(request);"
  ],
  [
    'custom-receiver-call',
    true,
    "function wrap<O,R>(f:LogOutputFormatter<O,R>,o:OutputHandlerOptions<O,R>):LogHandler<R>{return createOutputHandler(f,o);}\ninterface Sink{prefix:string}const sink:Sink={prefix:'x'};\nconst f:LogOutputFormatter<string,Sink>=function(r){return this.prefix;};\nconst w:LogConsumer<string,Sink>=function(text){};wrap(f,{consume:w}).call(sink,request);"
  ],
  [
    'custom-receiver-unbound',
    false,
    'function wrap<O,R>(f:LogOutputFormatter<O,R>,o:OutputHandlerOptions<O,R>):LogHandler<R>{return createOutputHandler(f,o);}\ninterface Sink{prefix:string}const f:LogOutputFormatter<string,Sink>=function(r){return this.prefix;};\nconst w:LogConsumer<string,Sink>=function(text){};wrap(f,{consume:w})(request);'
  ],
  [
    'wrong-writer-through-wrapper',
    false,
    "function wrap<O>(f:LogOutputFormatter<O>,o:OutputHandlerOptions<O>):LogHandler{return createOutputHandler(f,o);}\nwrap((r:LoggingRequest)=>'x',{consume:(value:number)=>{}});"
  ],
  [
    'narrow-union-through-wrapper',
    false,
    'function wrap<O>(f:LogOutputFormatter<O>,o:OutputHandlerOptions<O>):LogHandler{return createOutputHandler(f,o);}\nconst f:LogOutputFormatter<string|number>=r=>42;wrap(f,{consume:(value:string)=>{}});'
  ],
  [
    'custom-receiver-registration',
    false,
    'function wrap<O,R>(f:LogOutputFormatter<O,R>,o:OutputHandlerOptions<O,R>):LogHandler<R>{return createOutputHandler(f,o);}\ninterface Sink{prefix:string}const f:LogOutputFormatter<string,Sink>=function(r){return this.prefix;};\nconst w:LogConsumer<string,Sink>=function(text){};new Logger({handlers:[wrap(f,{consume:w})]});'
  ],
  [
    'method-adapter',
    true,
    "class Adapter{wrap<O,R>(f:LogOutputFormatter<O,R>,o:OutputHandlerOptions<O,R>):LogHandler<R>{return createOutputHandler(f,o);}}\nconst adapter=new Adapter();adapter.wrap((r:LoggingRequest)=>'x',{consume:(text:string)=>{}}).call(logger,request);"
  ],
  [
    'captured-callbacks',
    true,
    "function wrap<F extends LogOutputFormatter<string>,O extends OutputHandlerOptions<string>>(f:F,o:O){return createOutputHandler(f,o);}\nwrap((r:LoggingRequest)=>'x',{consume:(text:string)=>{}}).call(logger,request);"
  ],
  [
    'bound-adapter-call',
    true,
    "function wrap<O,R>(f:LogOutputFormatter<O,R>,o:OutputHandlerOptions<O,R>):LogHandler<R>{return createOutputHandler(f,o);}\ninterface Sink{prefix:string}const sink:Sink={prefix:'x'};const f:LogOutputFormatter<string,Sink>=function(r){return this.prefix;};\nconst w:LogConsumer<string,Sink>=function(text){};const bound=wrap(f,{consume:w}).bind(sink);bound(request);"
  ],
  ['timestamp-access', true, 'const value:number=request.timestamp;'],
  [
    'timestamp-constructor',
    true,
    "const record=LogRequest({message:'x',level:LogLevel.INFO,params:[],timestamp:0});const value:number=record.timestamp;"
  ],
  ['legacy-record-field', false, 'const value=request.timeStamp;'],
  [
    'legacy-replacement-field',
    false,
    'const t:LogTransformer=r=>({message:r.message,level:r.level,params:r.params,timeStamp:r.timestamp});'
  ],
  ['legacy-transform-type', false, "import {LogTransform} from './candidate';"],
  ['legacy-consumer-type', false, "import {LogWriter} from './candidate';"],
  ['legacy-write-option', false, "createOutputHandler(r=>'text',{write:(text:string)=>{}});"],
  [
    'legacy-transforms-option',
    false,
    'const options:OutputHandlerOptions<string>={transforms:[],consume:(text:string)=>{}};'
  ],
  [
    'global-transformer-methods',
    true,
    "const instance=new Logger({transformers:[r=>r]});const all:LogTransformer[]=instance.getAllTransformers();instance.clearTransformers().addTransformer(r=>r).removeTransformer(all[0]);instance.withContext({requestId:'42'}).addTransformer(r=>r);"
  ],
  [
    'default-transformer-methods',
    true,
    'defaultLogger.addTransformer(r=>r);const all:LogTransformer[]=defaultLogger.getAllTransformers();defaultLogger.clearTransformers();const owner=defaultLogger;owner.addTransformer(r=>r);'
  ],
  ['legacy-registration-method', false, 'logger.addTransform((r:LoggingRequest)=>r);'],
  ['legacy-constructor-data-type', false, "const data:LogRequestData={message:'x',timeStamp:0};"]
];
module.exports.expectedDiagnostics = {
  'partial-transform': [2739],
  'bad-transform-level': [2322],
  'bad-transform-params': [2322],
  'bad-transform-name': [2322],
  'async-transform': [2739],
  'unsafe-payload': [2571, 18046],
  'wrong-writer': [2769],
  'wrong-inline-operation': [2551],
  'reused-options-mismatch': [2769],
  'union-writer-narrow': [2769],
  'inline-receiver-required': [2684],
  'custom-receiver-required': [2684],
  'custom-receiver-wrong': [2345],
  'transform-receiver-required': [2684],
  'optional-transform-receiver': [2684],
  'union-transform-receiver': [2684],
  'optional-filter-receiver': [2684],
  'async-formatter': [2769],
  'async-writer': [2769],
  'async-writer-predeclared': [2769],
  'thenable-formatter': [2769],
  'thenable-writer': [2769],
  'async-return-union': [2769],
  'missing-writer': [2769],
  'bad-local-filter': [2769],
  'bad-local-level': [2769],
  'unknown-output-needs-narrowing': [2571, 18046],
  'incompatible-receiver-call': [2345],
  'optional-async-writer': [2769],
  'known-async-reused-options': [2769],
  'normalized-context-stays-strong': [2322],
  'union-options-receiver-required': [2684],
  'method-writer-mismatch': [2769],
  'custom-receiver-unbound': [2684],
  'wrong-writer-through-wrapper': [2345],
  'narrow-union-through-wrapper': [2345],
  'custom-receiver-registration': [2322],
  'legacy-record-field': [2551],
  'legacy-replacement-field': [2741],
  'legacy-transform-type': [2724],
  'legacy-consumer-type': [2614],
  'legacy-write-option': [2769],
  'legacy-transforms-option': [2322, 2353, 2561],
  'legacy-registration-method': [2551],
  'legacy-constructor-data-type': [2322, 2353, 2561]
};

// TS7 reports the same invalid receiver at its missing required property,
// rather than at the enclosing argument. Other rejection codes stay exact.
module.exports.nativeExpectedDiagnostics = {
  'custom-receiver-wrong': [2741]
};
