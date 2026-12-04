'use strict';

// Source bodies renamed; historical scenario IDs remain stable for comparison.
module.exports = [
  ['async-formatter', true, "createOutputHandler(async r=>'text',{consume:value=>{}});"],
  ['async-writer', true, "createOutputHandler(r=>'text',{consume:async text=>{}});"],
  [
    'async-writer-predeclared',
    true,
    "const w=async (text:string)=>{};\ncreateOutputHandler((r:LoggingRequest)=>'text',{consume:w});"
  ],
  ['thenable-formatter', true, 'createOutputHandler(r=>({then:()=>{}}),{consume:value=>{}});'],
  ['thenable-writer', true, "createOutputHandler(r=>'text',{consume:text=>({then:()=>{}})});"],
  [
    'async-return-union',
    true,
    "const f=(r:LoggingRequest):string|Promise<string>=>'text';\ncreateOutputHandler(f,{consume:value=>{}});"
  ],
  [
    'optional-async-writer',
    true,
    "declare const consume:((text:string)=>void)|((text:string)=>Promise<void>);\ncreateOutputHandler((r:LoggingRequest)=>'text',{consume});"
  ],
  [
    'known-async-reused-options',
    true,
    "const options={consume:async (text:string)=>{}};\ncreateOutputHandler((r:LoggingRequest)=>'text',options);"
  ],
  [
    'overloaded-formatter-promise',
    true,
    "function format(r:LoggingRequest):Promise<string>;function format(r:LoggingRequest):string;\nfunction format(r:LoggingRequest):Promise<string>|string{return Promise.resolve('x');}\nconst visible:Promise<string>=format(request);createOutputHandler(format,{consume:()=>{}});"
  ],
  [
    'overloaded-writer-promise',
    true,
    "function consume(text:string):Promise<void>;function consume(text:string):void;\nfunction consume(text:string):Promise<void>|void{return Promise.resolve();}\nconst visible:Promise<void>=consume('x');createOutputHandler((r:LoggingRequest)=>'x',{consume});"
  ],
  ['legacy-constructor-generic-input', true, "LogRequest({message:'x',level:LogLevel.INFO,params:[],timeStamp:0});"],
  [
    'mixed-constructor-generic-input',
    true,
    "LogRequest({message:'x',level:LogLevel.INFO,params:[],timestamp:1,timeStamp:0});"
  ]
];
module.exports.expectedDiagnostics = {};
