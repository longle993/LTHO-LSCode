// Browser interaction tests use an explicit fake native transport. Real .NET/SQL is tested separately.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
const require=createRequire(path.resolve(process.argv[2]??'.','package.json'));
const {chromium}=require('playwright');
let browser;try{browser=await chromium.launch();}catch{browser=await chromium.launch({channel:'chrome'});}
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];page.on('pageerror',e=>errors.push(e.stack??e.message));
page.on('dialog',dialog=>dialog.accept());
await page.addInitScript(()=>{
  const listeners=[];let serial=0,clipboard='';
  window.__emitNativeEvent=data=>listeners.forEach(listener=>listener({data}));
  window.__nativeCalls=[];
  window.__traceBatch=[];
  const doc=(id,text='',name='fixture.xml',filePath='C:\\Fixture\\fixture.xml')=>({id,path:filePath,name,text,encoding:'utf-8',bom:false,newline:'CRLF',version:1});
  const projectRoot=new URLSearchParams(location.search).has('workspaceLayoutFixture')
    ? 'C:\\Fixture\\'+'VeryLongWorkspaceFolder\\'.repeat(6)+'Source'
    : 'C:\\Fixture';
  const entityMainPath=projectRoot+'\\entity-main.xml';
  const entityDtdPath=projectRoot+'\\graph.dtd';
  const entityBodyPath=projectRoot+'\\Include\\XML\\UnitBeforeInsert.txt';
  const entityChildValue="((ma_vv like rtrim(@ma_vv) + '%'))";
  const entityDtdText="<!ENTITY UnitBeforeInsert SYSTEM 'UnitBeforeInsert'>\r\n<!ENTITY Job.Nested.Key.a \""+entityChildValue+"\">";
  const entityBodyText='if exists(select 1 where &Job.Nested.Key.a;)';
  const entityMainText="<!DOCTYPE root [<!ENTITY % graph SYSTEM 'graph.dtd'>%graph;]><root>&UnitBeforeInsert;</root>";
  const fixtureProject={id:'fixture',name:'Dự án thử UI',code:'Dự án thử UI',title:'Dự án thử UI',active:true,server:'.',database:'Fixture_App',sourcePath:projectRoot};
  const otherProject={id:'other',name:'Dự án lịch sử',code:'Dự án lịch sử',title:'Dự án lịch sử',active:true,server:'.',database:'Other_App',sourcePath:'C:\\Other',programPath:'C:\\Other\\Web',mobilePath:'C:\\Other\\Mobile'};
  const copyFixture=new URLSearchParams(location.search).has('copyFixture');
  const requestFixture=new URLSearchParams(location.search).has('requestFixture');
  const gotoFixture=new URLSearchParams(location.search).has('gotoFixture');
  if(requestFixture){
    localStorage.setItem('lscode.qlyc.roster',[
      'ma_bp\tma_nv\tten_nv','LTHO\tDEV01\tNhân viên A','LTHO\tDEV02\tNhân viên B','FSD\tDEV03\tNhân viên C',
    ].join('\n'));
  }
  const pastFile='C:\\Other\\Controller\\Main\\past.xml';
  const controllerDiagnosticPath=projectRoot+'\\App_Data\\Controllers\\Filter\\nhanvien.xml';
  const history=new Map([['other',[pastFile]]]);
  const controllerFiles=name=>[
    projectRoot+'\\Main\\'+name+'.aspx',
    ...['Dir','Filter','Grid','Report','Templates'].flatMap(folder=>['f','xml'].map(ext=>projectRoot+'\\App_Data\\Controllers\\'+folder+'\\'+name+'.'+ext)),
    projectRoot+'\\App_Data\\Controllers\\Templates\\Upload\\'+name+'.xml',
  ];
  let workspaceFiles=[projectRoot+'\\fixture.xml',projectRoot+'\\long.sql',
    projectRoot+'\\App_Data\\Controllers\\Dashboard\\Template\\unused.xml',
    projectRoot+'\\App_Data\\Controllers\\About.xml',...controllerFiles('nhanvien'),...controllerFiles('bophan')];
  const settings={theme:'Light',workspace:'C:\\Fixture',server:'.',database:'Fixture_App',integratedSecurity:true,sqlUser:'',trustCertificate:true,crystalPath:'',profiler18Path:'',shortcuts:{},activityCommands:null,projectLastAccess:{other:'2026-11-12T03:00:00Z'}};
  if(new URLSearchParams(location.search).has('christmasFixture'))settings.theme='Christmas';
  if(requestFixture){
    settings.standardCatalogUser='DEV01';
    settings.activityCommands=['request.command'];
  }
  const native={addEventListener:(_,fn)=>listeners.push(fn),postMessage:request=>{window.__nativeCalls.push(request);let result,error;
    switch(request.method){
      case 'studio.bootstrap':result={settings,projects:[fixtureProject,otherProject],snippets:[{key:'select',category:'SQL',body:'SELECT * FROM {{table}};',description:'Mẫu SELECT',position:0,param:''}],version:'ui-test'};break;
      case 'project.open':result=window.__holdProjectTargets
        ? {project:fixtureProject,targets:[],targetsDeferred:true}
        : request.payload.id==='other'?{project:otherProject,targets:[]}:
        {project:fixtureProject,targets:[{id:'project-app',server:'.',database:'Fixture_App'},{id:'project-sys',server:'.',database:'Fixture_Sys'}]};break;
      case 'project.targets':result=[{id:'project-app',server:'.',database:'Fixture_App'},{id:'project-sys',server:'.',database:'Fixture_Sys'}];break;
      case 'project.units':result=[];break;
      case 'project.history.clear':
        if(request.payload.id)history.delete(request.payload.id);else history.clear();
        result=true;break;
      case 'project.history':result=history.get(request.payload.id)??[];break;
      case 'project.history.list':result=[...history].filter(([,files])=>files.length).map(([projectId,files])=>({projectId,files}));break;
      case 'project.history.remove':{
        const {id,path}=request.payload;
        history.set(id,(history.get(id)??[]).filter(file=>file!==path));result=true;break;
      }
      case 'project.history.record':{
        const {id,path}=request.payload;
        history.set(id,[...new Set([path,...(history.get(id)??[])])]);result=true;break;
      }
      case 'advanceNote.load':result={projectId:request.payload.projectId,items:[],filePath:''};break;
      case 'advanceNote.save':result={...request.payload,filePath:''};break;
      case 'advanceNote.generateUpdate':result={outputPath:projectRoot+'\\TEST-PC-Update-Fixture',
        fileCount:request.payload.item.sourceFiles.length,scriptFiles:[]};break;
      case 'project.refreshConfig':result=projectRoot+'\\web.config';break;
      case 'project.structure.preview':result={path:projectRoot+'\\Controller\\Structure\\App',count:2};break;
      case 'project.structure.clear':result=2;break;
      case 'project.commands':
        result=request.payload.kind==='mobile'
          ? [{entry:{id:'mobile1',caption:'Mobile bán hàng',sysId:'MobileSales',commandId:'mobile1',link:''},children:[]}]
          : [
              {entry:{id:'menu-parent',caption:'Hệ thống',sysId:'',commandId:'',link:''},children:[
                {entry:{id:'menu-child',caption:'Cấu hình hệ thống',sysId:'HR',commandId:'SystemConfig',link:'systemconfig.aspx'},children:[]},
              ]},
              {entry:{id:'menu1',caption:'Nhân viên',sysId:'HR',commandId:'Dir',link:'nhanvien.aspx',menuType:'D'},children:[]},
              {entry:{id:'menu2',caption:'Bộ phận',sysId:'HR',commandId:'Dept',link:'bophan.aspx',
                menuType:new URLSearchParams(location.search).has('stagedSourceFixture')?'R':'D'},children:[]},
              {entry:{id:'menu3',caption:'Thông tin nhân viên',sysId:'HR',commandId:'Info',link:'hrEmployeeInformation.aspx'},children:[]},
              {entry:{id:'separator',caption:'-',sysId:'',commandId:'',link:''},children:[]},
              ...(request.payload.refresh?[{entry:{id:'menu4',caption:'Menu vừa thêm',sysId:'HR',commandId:'NewMenu',link:'newmenu.aspx'},children:[]}]:[]),
            ];
        break;
      case 'project.menu.details':{
        const values={wmenu_id0:'03.69.02',wmenu_id:'03.69.43',menu_id:'Dir',bar:'Nhân viên',bar2:'Employee',link:'nhanvien.aspx',sysid:'HR',parameter:'',syscode:'',type:'D',status:'1',icon_url:'',icon:''};
        result={mode:'edit',fields:Object.keys(values).map(name=>({name,type:'varchar',maxLength:80})),values,version:'fixture',canSave:true};break;
      }
      case 'project.menu.resources':result={controllers:['HR'],tables:['DanhMuc','hr.NhanVien'],resources:[
        {kind:'Dir',paths:['App_Data\\Controllers\\Dir\\nhanvien.xml'],files:[
          {path:'App_Data\\Controllers\\Dir\\nhanvien.xml',tables:['hr.NhanVien']},
        ]},
        {kind:'Filter',paths:[]},
        {kind:'Grid',paths:['App_Data\\Controllers\\Grid\\nhanvien.f']},
        {kind:'Main',paths:['Main\\nhanvien.aspx']},
      ]};break;
      case 'catalogSource.discover':result={controllers:['HR'],tables:['DanhMuc'],resources:[
        {kind:'Grid',paths:['App_Data\\Controllers\\Grid\\HR.xml']},
      ]};break;
      case 'catalogSource.preview':result={fingerprint:'catalog-fixture',hasMain:true,
        files:[{path:'App_Data\\Controllers\\Grid\\CatalogDemo.xml',text:"<grid table='DanhMucDemo' />"}]};break;
      case 'project.menu.new':{
        const values={wmenu_id0:'03.69.02',wmenu_id:'03.69.44',menu_id:'AA.00.01',bar:'',bar2:'',link:'',sysid:'',parameter:'',syscode:'',type:'',status:'1',icon_url:'',icon:''};
        result={mode:'new',fields:Object.keys(values).map(name=>({name,type:'varchar',maxLength:80})),values,version:'',canSave:true};break;
      }
      case 'project.menu.save':{
        const {values}=request.payload;
        result={mode:'edit',fields:Object.keys(values).map(name=>({name,type:'varchar',maxLength:80})),values,version:'saved-fixture',canSave:true};break;
      }
      case 'catalogDescription.preview':result={fingerprint:'catalog-description-fixture',
        sql:'CREATE TABLE [dbo].['+request.payload.design.table+'] (...);',
        files:[{path:'App_Data\\Controllers\\Dir\\'+request.payload.design.source.controller+'.xml',text:'<controller />'}]};break;
      case 'catalogDescription.apply':result=['C:\\Fixture\\App_Data\\Controllers\\Dir\\zdm_diem_danh_gia_theo_he_so.xml'];break;
      case 'workspace.folder':result='C:\\Fixture\\Output';break;
      case 'diff.folder':result=[{relativePath:'sample.sql',status:'Changed',leftPath:'',rightPath:'',detail:''}];break;
      case 'templateStudio.open':
      case 'templateStudio.create':
        if (location.search.includes('studioKindsFixture')) {
          if (request.method==='templateStudio.open'&&window.__studioManifestMissing) {
            result={missingProject:true};
            break;
          }
          window.__studioManifestMissing=false;
          const tables = () => [{name:'#Demo',from:'$',mode:'object',columns:[
            {name:'Code',path:'$.code',type:'varchar(16)',key:false,required:false},
          ]}];
          result={project:{projectName:'Studio GET/SET mẫu',templates:[
            {id:'kind-set',kind:'set',templateCode:'shared',execute:'dbo.usp_SetDemo',sampleJson:'{"code":"mẫu"}',tables:tables()},
            {id:'kind-get',kind:'get',templateCode:'shared',execute:'dbo.usp_GetDemo',sampleJson:'',tables:tables()},
          ]},skippedTemplates:[]};
          break;
        }
        result={project:{projectName:'Studio mẫu',templates:[
        {templateCode:'registered',execute:'dbo.usp_Registered',sampleJson:'{}',tables:[]},
        {templateCode:'existing',execute:'dbo.usp_Existing',sampleJson:'{}',tables:[
          {name:'#Master',from:'$',mode:'object',columns:[{name:'Code',path:'$.code',type:'varchar(16)',key:false,required:false}]},
        ]},
      ]},skippedTemplates:['invalid.json']};break;
      case 'templateStudio.save':{
        (window.__studioSaves??=[]).push(request.payload.project);
        const issues=request.payload.project.templates.flatMap(template=>template.tables.flatMap((table,tableIndex)=>
          table.columns.flatMap((field,fieldIndex)=>field.defaultJson==='{'?[{
            templateCode:template.templateCode,table:table.name,tableIndex,field:field.name,fieldIndex,
            location:'Default (JSON)',message:'Default/constant: Invalid JSON.',
          }]:[])));
        result={valid:issues.length===0,issues};break;
      }
      case 'templateStudio.renameTable':
      case 'templateStudio.renameField':{
        const {template,table,field,name}=request.payload;
        if(field===undefined) template.tables[table].name=name;
        else template.tables[table].columns[field].name=name;
        result=template;break;
      }
      case 'templateStudio.inferFields':{
        if (request.payload.sample==='{') error={code:'fixture',message:'JSON không hợp lệ ở dòng 1.'};
        else result={fields:[{name:'quantity',path:'$.quantity',type:'int',key:false,required:false}],skipped:1,
          from:request.payload.sample.startsWith('"data"')?'$.data[*]':null};
        break;
      }
      case 'templateStudio.json':
        result={diagnostics:[],json:JSON.stringify({template:request.payload.template.templateCode})};break;
      case 'templateStudio.importTemplate':{
        const value=JSON.parse(request.payload.text);
        if (!value.tables) error={code:'fixture',message:'Thiếu danh sách bảng.'};
        else result={templateCode:value.template,version:value.version,execute:value.execute,tables:value.tables.map(table=>({
          ...table,name:table.name.replace(/^#/,''),columns:Object.entries(table.columns).map(([name,column])=>({
            name,...column,defaultJson:column.default===undefined?'':JSON.stringify(column.default),
            allowedValuesText:column.allowedValues?.join(',')
          }))
        }))};
        break;
      }
      case 'templateStudio.deleteFields':{
        const {template,table,fields}=request.payload;
        result=structuredClone(template);
        result.tables[table].columns=result.tables[table].columns.filter((_,index)=>!fields.includes(index));
        break;
      }
      case 'sourceCollection.versions':result=[
        {group:'FBO-FBI',version:'ZZZCHÉP SOURCE VÀO FOLDER App_Data',roots:['C:\\SourceCollection\\FBO-FBI\\ZZZCHÉP SOURCE']},
        {group:'FBO-FBI',version:'FBOR2SP22.9',roots:['C:\\SourceCollection\\FBO-FBI\\FBOR2SP22.9']},
        {group:'FAW',version:'FAW22',roots:['C:\\SourceCollection\\FAW\\FAW22']},
        {group:'FBO-FBI',version:'FBOR2SP24.2.2',roots:['C:\\SourceCollection\\FBO-FBI\\FBOR2SP24.2.2']},
        {group:'FAW',version:'FAW30',roots:['C:\\SourceCollection\\FAW\\FAW30']},
        {group:'FBO-FBI',version:'FBOR2SP23',roots:['C:\\SourceCollection\\FBO-FBI\\FBOR2SP23']},
      ];break;
      case 'sourceCollection.default.read':result='';break;
      case 'sourceCollection.default.save':result=request.payload.version;break;
      case 'catalogSource.export':result={folder:'C:\\Fixture\\Output\\CatalogDemo',files:['CatalogDemo.xml']};break;
      case 'project.menu.insertScript':result="-- dbo.wcommand\r\nINSERT INTO dbo.wcommand ([wmenu_id]) VALUES ('menu1')\r\nGO\r\n\r\n-- dbo.command\r\nINSERT INTO dbo.command ([menu_id]) VALUES ('Dir')\r\nGO\r\n";break;
      case 'project.employeeTabs':result=[{sysId:'hrPIGeneralInformation',caption:'Thông tin chung'},{sysId:'hrPIPassportVisa',caption:'Hộ chiếu, thị thực'}];break;
      case 'project.controller':{
        const link=request.payload.link;
        const files=controllerFiles(link==='hrEmployeeInformation.aspx'?'hrPIGeneralInformation':link.replace(/\.aspx$/,''));
        if(link==='hrEmployeeInformation.aspx') files[0]=projectRoot+'\\Main\\hrEmployeeInformation.aspx';
        result={file:files[0],files};
        if(copyFixture){
          const primary=files.filter((path,index)=>index===0||path.includes('\\Filter\\'));
          primary.push(projectRoot+'\\App_Data\\Controllers\\Templates\\Excel\\NhanVien.xlsx');
          result={file:files[0],files:request.payload.primaryOnly ? primary : [...new Set([...primary,...files])],stores:[]};
          break;
        }
        if(new URLSearchParams(location.search).has('stagedSourceFixture')){
          const primary=files.filter((path,index)=>index===0||path.includes('\\Filter\\')||path.includes('\\Grid\\'));
          if(request.payload.primaryOnly){
            result={file:files[0],files:primary,stores:[]};
            if (request.payload.stream && window.__holdPrimary) {
              window.__releasePrimary=()=>listeners.forEach(fn=>fn({data:{requestId:request.requestId,result}}));
              const reportPrimary=count=>listeners.forEach(fn=>fn({data:{type:'project.controller.progress',requestId:request.requestId,
                source:{file:files[0],files:primary.slice(0,count),stores:[]}}}));
              window.__nextPrimary=()=>reportPrimary(4);
              queueMicrotask(()=>reportPrimary(2));
              return;
            }
            break;
          }
          const template=projectRoot+'\\App_Data\\Controllers\\Templates\\Excel\\'+link.replace(/\.aspx$/,'')+'_01.xlsx';
          const full={file:files[0],files:[...files,template],stores:[]};
          window.__releaseController??={};
          window.__releaseController[link]=()=>listeners.forEach(fn=>fn({data:{requestId:request.requestId,result:full}}));
          return;
        }
        break;
      }
      case 'project.controller.invalidate':case 'workspace.openTemplate':result=true;break;
      case 'controller.copy.preview':case 'controller.copy.execute':{
        const {root,destination,files}=request.payload;
        result=files.map(({path,fileName,overwriteToken})=>{
          const relativePath=path.slice(root.length+1);
          const targetPath=destination+'\\'+relativePath.replace(/[^\\]+$/,fileName||path.split('\\').at(-1));
          const conflict=path.endsWith('nhanvien.f');
          if(request.method.endsWith('.preview'))
            return {path,relativePath,targetPath,status:conflict?'conflict':'ready',
              overwriteToken:conflict?'fixture-overwrite-token':undefined};
          return {path,relativePath,targetPath,status:conflict&&!overwriteToken?'skipped':'copied'};
        });
        break;
      }
      case 'project.controllerDiagnostics':{
        const text=request.payload.buffers?.[controllerDiagnosticPath]??'';
        const belongs=(request.payload.files??[]).some(file=>file.toLowerCase()===controllerDiagnosticPath.toLowerCase());
        result={diagnostics:belongs&&!text.includes('<!ENTITY MissingEntity ')?[{
          path:controllerDiagnosticPath,line:2,column:3,severity:'error',
          message:"Reference to undeclared entity 'MissingEntity'.",
        }]:[]};break;
      }
      case 'project.details':result={programPath:'C:\\Fixture\\program.exe',updatePath:'C:\\Fixture\\update',metadata:'<project><FolderName>Dự án thử UI</FolderName></project>'};break;
      case 'window.new':result=true;break;
      case 'recovery.load':result=[];break;
      case 'workspace.list':{
        const prefix=request.payload.path+'\\', entries=new Map();
        for (const path of workspaceFiles.filter(file=>file.startsWith(prefix))) {
          const [name,...children]=path.slice(prefix.length).split('\\');
          entries.set(name,{name,path:prefix+name,directory:children.length>0});
        }
        result=[...entries.values()].sort((a,b)=>Number(b.directory)-Number(a.directory)||a.name.localeCompare(b.name));break;
      }
      case 'workspace.files':result=['C:\\Fixture\\fixture.xml','C:\\Fixture\\long.sql'];break;
      case 'workspace.search':
        result=request.payload.query==='needle' && request.payload.firstPerFile
          ? [{path:projectRoot+(request.payload.path.endsWith('\\Filter')
            ? '\\App_Data\\Controllers\\Filter\\fixture.xml' : '\\fixture.xml'),line:2,column:3,preview:'<root>needle</root>'}] : [];
        break;
      case 'workspace.reveal':result=true;break;
      case 'document.openMany':{
        const entityFixture=window.__entityFixture||new URLSearchParams(location.search).has('entityFixture');
        result=window.__bulkOpenCount
          ? Array.from({length:window.__bulkOpenCount},(_,index)=>doc('open-'+(++serial),'<root>bulk-'+index+'</root>','bulk-'+index+'.xml',projectRoot+'\\bulk-'+index+'.xml'))
          : entityFixture
            ? [doc('open-'+(++serial),entityMainText,'entity-main.xml',entityMainPath)]
            : [doc('open-'+(++serial),'<root>Tiếng Việt</root>','fixture.xml',
              gotoFixture ? projectRoot+'\\App_Data\\Controllers\\Dir\\fixture.xml' : undefined)];break;
      }
      case 'document.open':{
        if(request.payload.sqlOnly){
          result=doc('open-'+(++serial),'CREATE VIEW dbo.vw_TonKho AS SELECT 1 AS TonKho;','vw_TonKho.sql','C:\\Fixture\\vw_TonKho.sql');
          break;
        }
        const requested=request.payload.path;
        const entityFixture=window.__entityFixture||new URLSearchParams(location.search).has('entityFixture');
        const filePath=requested??(entityFixture?entityMainPath:'C:\\Fixture\\fixture.xml');
        const text=filePath===entityBodyPath?entityBodyText:filePath===entityDtdPath?entityDtdText:
          entityFixture&&(filePath===entityMainPath||filePath.endsWith('fixture.xml'))?entityMainText:
          filePath.toLowerCase()===controllerDiagnosticPath.toLowerCase()?'<root>\r\n  &MissingEntity;\r\n</root>':
          filePath.endsWith('nhanvien.xml')?'<root>\r\n<fields/>\r\n<toolbar/>\r\n<command><text><![CDATA[SELECT 42 AS x]]></text></command>\r\n<query>SELECT 43 AS y</query>\r\n<script><![CDATA[const z = 1;]]></script>\r\n</root>':'<root>Tiếng Việt</root>';
        result=doc('open-'+(++serial),text,filePath.split(/[\\/]/).at(-1),filePath);break;
      }
      case 'workspace.duplicate':result=request.payload.path.replace(/(\.[^.]+)$/, '_copy$1');workspaceFiles.push(result);break;
      case 'workspace.rename':{
        const {path,name}=request.payload;
        result=path.slice(0,path.lastIndexOf('\\')+1)+name;
        workspaceFiles=workspaceFiles.map(file=>file===path||file.startsWith(path+'\\')?result+file.slice(path.length):file);
        break;
      }
      case 'document.save':result={...doc(request.payload.id,request.payload.text,request.payload.name??'Untitled.sql',request.payload.path??'C:\\Fixture\\saved.sql'),version:request.payload.version+1};break;
      case 'settings.read':result=settings;break;
      case 'document.changed':result=false;break;
      case 'clipboard.read':result=clipboard;break;
      case 'clipboard.write':clipboard=request.payload.text;result=true;break;
      case 'schema.definitions':{
        const statuses=['readable','encrypted','unavailable','missing'];
        result=request.payload.names.split(',').map((value,index)=>{
          const [schema,objectName]=value.trim().split('.');
          const status=statuses[index]??'missing';
          return {name:value.trim(),schema,objectName,type:status==='missing'?null:index===1?'V':'P',
            status,definition:status==='readable'?'CREATE PROCEDURE dbo.usp_DonHang AS SELECT 42;':null};
        });
        break;
      }
      case 'sql.connectDatabases':result={connection:{id:'local-master',server:'Fixture',database:'master'},databases:['Fixture_Local','Fixture_Other']};break;
      case 'sql.selectDatabase':result={id:'local-fixture',server:'Fixture',database:request.payload.database};break;
      case 'update.info':result={currentVersion:'1.1.1'};break;
      case 'update.check':
        if(window.__updateNetworkError)error={code:'failed',message:'Lỗi mạng giả lập'};
        else if(window.__updateHotfix)result={currentVersion:'1.1.9',currentBuild:1,availableVersion:'1.1.9',availableBuild:2};
        else result={currentVersion:'1.1.1',availableVersion:window.__updateOffer?'1.1.2':null};
        break;
      case 'update.prepare':result={token:'fixture-update'};break;
      case 'update.cancel':result=true;break;
      case 'settings.save':
        if(window.__settingsSaveError) error={code:'failed',message:'Lỗi lưu cài đặt giả lập'};
        else result=true;
        break;
      case 'window.close':case 'document.close':case 'recovery.save':case 'operation.cancel':case 'profiler.stop':result=true;break;
      case 'sql.connect':result={id:'target-'+(++serial),server:request.payload.server,database:request.payload.database};break;
      case 'sql.execute':
        if(window.__failSql){error={code:'sql_error',message:'Lỗi SQL fixture'};break;}
        if(request.payload.sql.includes('INVALID_SEQUENCE_FIXTURE')){
          const message="Unknown object type 'SEQUENCE' used in a CREATE, DROP, or ALTER statement.";
          error={code:'failed',message,details:[{line:1,message,procedure:''}]};break;
        }
        if(request.payload.sql.includes('CREATE TABLE dbo.BangMoiFixture')) window.__createdTableTarget=request.payload.targetId;
        if(/\b(?:CREATE|ALTER)\s+(?:PROC|PROCEDURE)\b/i.test(request.payload.sql)){
          result={tables:[],messages:[],durationMs:8,truncated:false};break;
        }
        result={tables:[{columns:['Mã','Tên','Giá trị'],rows:Array.from({length:5000},(_,i)=>[String(i),'Tiếng Việt '+i,i===0?null:'1000000000.123456789'])},{columns:['Bảng phụ'],rows:[['Dòng bảng hai']]}],messages:['Query fixture'],durationMs:12,truncated:true};break;
      case 'sql.complete':
        result=request.payload.inline&&location.search.includes('ghostFixture')
          ?['SELECT','SET'].filter(text=>text.startsWith(request.payload.prefix.toUpperCase()))
            .map(text=>({text,insertText:text,description:'Fixture SQL',isSnippet:false,isKeyword:true}))
          :request.payload.text===''?['COUNT','AS','IS NOT NULL','AND','BETWEEN','DESC','ASC'].map(text=>({text,isSnippet:false})):[];
        break;
      case 'javascript.complete':result=[];break;
      case 'xml.complete':{
        const {text,offset}=request.payload;
        const prefix=text.slice(0,offset);
        const fixtures=[
          ['<loo','<lookup',location.search.includes('ghostFixture')
            ?'<items style="AutoComplete" controller="{{0-controller}}" />'
            :'<lookup field="{{0-ma_demo}}"/>','xml',true],
          ['Dec','Decimal','Decimal','xml',false],
          ['<fie','<field','<field name="{{0-field}}" />','xml',true],
          ['<query>se','SELECT','SELECT','sql',false],
          ['getI','getItem',"getItem('{{0-ma_demo}}')",'javascript',true],
          ['@@us','@@userID','@@userID','sql',false],
          ['backg','background-color','background-color','css',false],
        ];
        const partitionPrefix=prefix.match(/@@[\w$]*$/)?.[0];
        const partition='@@prime$partition$current';
        const fixture=fixtures.find(([suffix])=>prefix.endsWith(suffix))??
          (partitionPrefix&&partition.startsWith(partitionPrefix)?[partitionPrefix,partition,partition,'sql',false]:null);
        if(!fixture){result=null;break;}
        const [suffix,label,insertText,language,isSnippet]=fixture;
        const tail=text.slice(offset).match(label.startsWith('<')?/^[\w$-]*>?/:/^[\w$-]*/)?.[0]??'';
        const start=offset-(suffix.startsWith('<query>')?'se'.length:suffix.length);
        result={start,end:offset+tail.length,language,
          suggestions:[{text:label,insertText,description:'Fixture IntelliSense',isSnippet,isKeyword:label==='SELECT'}]};
        break;
      }
      case 'xml.validate':case 'xml.viewWidth':result=null;break;
      case 'xml.include':{
        if(request.payload.text.includes('&Job.Nested.Key.a;')){
          window.__nestedEntityPayload=request.payload;
          result={path:entityDtdPath,line:2,column:31,name:'Job.Nested.Key.a',start:entityDtdText.indexOf(entityChildValue),length:entityChildValue.length};
        }else if(request.payload.text.includes('&UnitBeforeInsert;')){
          result={path:entityBodyPath,line:1,column:1,name:'UnitBeforeInsert',start:0,length:entityBodyText.length};
        }else result=null;
        break;
      }
      case 'xml.diagnostics':{
        const missing=request.payload.text.includes('&MissingEntity;')&&
          !request.payload.text.includes('<!ENTITY MissingEntity ');
        result=missing
          ? {diagnostic:{line:2,column:3,message:"Reference to undeclared entity 'MissingEntity'."},warnings:[]}
          : {diagnostic:null,warnings:request.payload.text.includes('SELECT 42 AS x')?
            [{line:2,column:2,message:"Field 'missing' đã khai báo nhưng chưa có trong <views>."}]:[]};
        break;
      }
      case 'xml.controllerInfo':result={kind:'Dir',type:'',table:'fixture_table',key:'code',order:'code',procedures:[]};break;
      case 'xml.controllerPreview':
        if (window.__typedPreview) {
          result={kind:'dir',title:'Bố cục Dir mẫu',toolbar:['Mới',null,'Kết xuất'],toolbarCommands:['New','break','Export'],views:[{name:'Dir',columns:[],layout:{
            widths:[130,200],rows:[
              [{name:'active',label:'Đang dùng',isLabel:true,column:1,span:1},
                {name:'active',label:'Đang dùng',column:2,span:1,control:{kind:'boolean'}}],
              [{name:'start',label:'Ngày hiệu lực',isLabel:true,column:1,span:1},
                {name:'start',label:'Ngày hiệu lực',column:2,span:1,control:{kind:'date',required:true}}],
              [{name:'note',label:'Ghi chú',isLabel:true,column:1,span:1},
                {name:'note',label:'Ghi chú',column:2,span:1,control:{kind:'multiline',rows:3}}],
              [{name:'divider',label:'',column:1,span:2,isBreak:true}],
              [{name:'foreign',label:'',column:1,span:1,description:'Ngoại tệ',isColumnCaption:true},
                {name:'base',label:'',column:2,span:1,description:'Hạch toán',isColumnCaption:true}],
            ],rowTracks:[{widths:[130,200],anchor:-1},{widths:[110,240],anchor:-1},{widths:[110,240],anchor:-1}],
            categories:[{label:'Nhóm mẫu',widths:[130,200],rows:[[{name:'sample',label:'Trường mẫu',isLabel:true,column:1,span:1}]]}],
            bottom:{widths:[130,200],rows:[[{name:'last',label:'Dòng cuối',isLabel:true,column:1,span:1}]]},
          }}]};
          break;
        }
        result=window.__previewDir ? {
        kind:'dir', title:'Khai báo nhân viên', subtitle:'Thông tin nhân viên', toolbar:['Lưu'],
        views:[{name:'Dir', columns:[], layout:{widths:[120,40,60,320],rows:[
          [{name:'nam',label:'Năm',isLabel:true,column:1,span:1},{name:'nam',label:'Năm',isLabel:false,column:2,span:2}],
          [{name:'ma_nv',label:'Mã nhân viên',isLabel:false,column:4,span:1}]
        ],categories:[{label:'Chi tiết',widths:[540],rows:[
          [{name:'method',label:'Cách tính',description:'1 - Theo thời gian',column:1,span:1}],
          [{name:'salary',label:'Bảng lương',column:1,span:1,detail:{controller:'SalaryDetail',columns:[
            {name:'rate',label:'Mức lương',width:90}
          ]}}]
        ]},{label:'Phụ cấp',widths:[540],rows:[
          [{name:'allowance',label:'Mức phụ cấp',column:1,span:1}]
        ]}]}}]
      } : {kind:'grid',title:'Cập nhật thông tin lương nhân viên',subtitle:'Cập nhật thông tin lương, tài khoản ngân hàng…',
        toolbar:['Mới','Sửa','Xoá',null,'Tìm','xem','Chép dữ liệu'],
        toolbarCommands:['New','Edit','Delete','Separate','Search','View','Copy'],
        views:[{name:'Grid',columns:[{name:'ma_nv',label:'Mã nhân viên',width:110},
          {name:'ten',label:'Họ và tên',width:160},{name:'ma_bp',label:'Bộ phận',width:240}]}]};break;
      case 'schema.objects':result={columns:['Schema','Name','Type','Id','Modified','Badge'],
        rows:[['dbo','DanhMuc','USER_TABLE','1','2026-12-18 09:00','TB']]};break;
      case 'table.names':result={columns:['Schema','Name'],rows:[['dbo','DanhMuc']]};break;
      case 'table.catalog':result={columns:['Schema','Name'],rows:[
        ['dbo','DanhMuc_Archive'],['dbo','DanhMuc'],['hr','NhanVien'],
        ...(window.__createdTableTarget===request.payload.targetId?[['dbo','BangMoiFixture']]:[]),
      ]};break;
      case 'table.structure':result={columns:['Cột','Kiểu dữ liệu','Khóa'],rows:[['code','INT','PK · PK_DanhMuc'],...(!window.__columnDropped?[['label','NVARCHAR(20)','']]:[])]};break;
      case 'table.metadata':result={columns:[{name:'code',sqlType:'INT',key:'PK · PK_DanhMuc',primaryKey:true,nullable:false,identity:false,computed:false,generated:0,writable:true},...(!window.__columnDropped?[{name:'label',sqlType:'NVARCHAR(20)',key:'',primaryKey:false,nullable:true,identity:false,computed:false,generated:0,writable:true}]:[])]};break;
      case 'table.addScript':result='ALTER TABLE [dbo].[DanhMuc] ADD [label] NVARCHAR(20) NULL;';break;
      case 'table.alterScript':result='ALTER TABLE [dbo].[DanhMuc] ALTER COLUMN [label] NVARCHAR(20) NULL;';break;
      case 'table.script':result=request.payload.action==='alter'?'ALTER TABLE [dbo].[DanhMuc] ALTER COLUMN [label] NVARCHAR(20) NULL;':request.payload.action==='drop'?'ALTER TABLE [dbo].[DanhMuc] DROP COLUMN [label];':request.payload.action==='create'?'CREATE TABLE [dbo].[DanhMuc] ([code] INT);':request.payload.action==='log'?'SELECT [label] FROM sys.columns;':request.payload.action==='addmanual'?'ALTER TABLE [dbo].[DanhMuc] ADD [new_column] NVARCHAR(16) NULL;':'ALTER TABLE [dbo].[DanhMuc] ADD [label] NVARCHAR(20) NULL;';break;
      case 'table.write':result=1;break;
      case 'table.writeBatch':result={conflict:request.payload.rows.some(row=>row.values.includes('duplicate-fixture'))?0:null};break;
      case 'table.dropColumns':window.__columnDropped=true;result=true;break;
      case 'table.createScript':result='CREATE TABLE [dbo].[DanhMuc] ([code] INT);';break;
      case 'table.view': {
        const offset=request.payload.offset??0;
        if(window.__pagedTable && request.payload.table==='BangMoiFixture'){
          const rows=Array.from({length:Math.min(200,1201-offset)},(_,index)=>[String(offset+index+1),'Dòng mẫu']);
          result={data:{columns:['code','label'],rows},snapshotId:'fixture-page-'+offset,hasMore:offset+rows.length<1201};
        } else {
          result={data:{columns:['code','label'],rows:request.payload.where?.includes("LIKE N'%ab%'")?[]:[['1','x'],['2','y']]},snapshotId:'fixture-preview'};
        }
        break;
      }
      case 'table.insertScript':result='INSERT INTO [dbo].[DanhMuc] ([code]) VALUES (1);';break;
      case 'profiler.defaults':result={filter:'Fixture',profilerPath:'C:\\Fixture\\PROFILER.EXE',authentication:'SQL Server · profile'};break;
      case 'file.pick':result='C:\\CustomSSMS\\PROFILER.EXE';break;
      case 'profiler.start':result={engine:'ssms18'};break;
      case 'profiler.read':result={events:window.__traceBatch.splice(0),dropped:0,truncated:false};break;
      case 'project.discover':result=[{name:'Project Fixture',folder:'C:\\Fixture\\Application',configPath:'C:\\Fixture\\Application\\web.config'}];break;
      case 'project.sync':result=true;break;
      case 'project.standard.sync':{
        settings.standardCatalogUser=request.payload.currentUser;
        result={currentUser:settings.standardCatalogUser,summary:{added:0,updated:0,unchanged:2,skipped:0},projects:[fixtureProject,otherProject]};
        break;
      }
      case 'requestTracking.info':result={defaultUser:settings.standardCatalogUser??''};break;
      case 'requestTracking.statuses':result={columns:['Mã','Tên'],rows:[['HT','Hoàn thành'],['OK','Test OK']]};break;
      case 'requestTracking.save':result=true;break;
      case 'requestTracking.errors':result={columns:['Số yêu cầu','Dự án','Nội dung lỗi'],rows:[['fixture-a','DA01','Lỗi mẫu']]};break;
      case 'requestTracking.list':result={columns:['Số yêu cầu','Dự án','Ngày duyệt','Người xử lý','Trạng thái','Nội dung','Tester','Hạn hoàn thành'],rows:[
        ['fixture-a','DA01','01/12/2026','DEV03','HT','Yêu cầu mẫu A','QA01',new Date().toLocaleDateString('en-GB')],['fixture-b','DA02','02/12/2026','DEV03','OK','Yêu cầu mẫu B','QA02',null],
      ]};break;
      case 'requestTracking.categories':{
        const {requestId}=request.payload;
        if(window.__requestCategoryError){
          error={code:'fixture',message:'Nguồn thử chưa cấu hình Category.'};
          break;
        }
        const columns=['Mã đầu mục','Đầu mục','Chọn','Số lượng','Lập trình','Tester'];
        const rows=requestId==='fixture-a' ? [['01','Bổ sung chứng từ','1','2.3750','DEV03','QA01']]
          : [['02','Thêm báo cáo','0','0','','']];
        result={columns,rows};
        break;
      }
      case 'requestTracking.statistics':{
        const months=Array.from({length:12},(_,index)=>[`T${index+1}`,`SL T${index+1}`]).flat();
        const makeRow=(code,jan,other,totals)=>[code,...jan,...other,...Array(20).fill('0'),...totals];
        result={columns:['Nhân viên',...months,'Tổng YC','Tổng SL','TB YC','TB SL'],rows:[
          makeRow('DEV01',['2','1.2500'],['1','0.5000'],['3','1.7500','1.50','0.88']),
          makeRow('DEV02',['4','2.3750'],[null,null],['4','2.3750','2.00','1.19']),
          makeRow('DEV03',['5','7.5000'],['0','0.0000'],['5','7.5000','2.50','3.75']),
        ]};
        break;
      }
      case 'project.list':result=[fixtureProject,otherProject];break;
      case 'catalog.references':result={columns:['Schema','Table','Column','Type'],rows:[]};break;
      case 'catalog.load':result={signature:'fixture-schema',columns:[{name:'code',type:'nvarchar',nullable:false,identity:false,computed:false,generated:0,managed:false,hasDefault:false},{name:'label',type:'nvarchar',nullable:true,identity:false,computed:false,generated:0,managed:false,hasDefault:false},...['user_id0','user_id2','datetime0','datetime2'].map(name=>({name,type:name.startsWith('user')?'int':'datetime',nullable:true,identity:false,computed:false,generated:0,managed:true,hasDefault:false}))],data:{columns:['code','label','user_id0','user_id2','datetime0','datetime2'],rows:[['one',null,null,null,null,null],[':null','literal',null,null,null,null]]}};break;
      case 'catalog.clipboard.write':result=request.payload.rows.map(r=>r.map(v=>'"'+(v??'').replaceAll('"','""')+'"').join('\t')).join('\r\n');break;
      case 'text.export':result=request.payload.name;break;
      default:error={code:'fixture',message:'Fixture không hỗ trợ '+request.method};
    }
    const reply=()=>listeners.forEach(fn=>fn({data:{protocolVersion:1,requestId:request.requestId,result,error}}));
    if (request.method==='studio.bootstrap'&&new URLSearchParams(location.search).has('startupFlowFixture')&&request.payload.deferSnippets) {
      window.__releaseStartupFlow=reply;
    } else if (request.method==='workspace.search'&&window.__holdSearchResults) {
      window.__releaseSearchResults=reply;
      setTimeout(()=>listeners.forEach(fn=>fn({data:{type:'workspace.search.progress',requestId:request.requestId,hits:result}})),10);
    } else if (request.method==='schema.definitions'&&window.__holdDefinitionLookup) {
      window.__cancelDefinitionLookup=()=>{error={code:'cancelled',message:'Đã dừng'};reply();};
    } else if(request.method==='update.check'&&window.__holdUpdateCheck) window.__releaseUpdateCheck=reply;
    else if (request.method==='recovery.save'&&request.payload.documents.length&&window.__holdRecoverySave) window.__releaseRecoverySave=reply;
    else if (request.method==='document.changed'&&window.__holdDocumentCheck) window.__releaseDocumentCheck=reply;
    else if (request.method==='project.refreshConfig'&&window.__holdProjectRefresh) window.__releaseProjectRefresh=reply;
    else if (request.method==='project.targets'&&window.__holdProjectTargets) window.__releaseProjectTargets=reply;
    else if (request.method==='project.commands'&&request.payload.kind==='web'&&window.__holdWebMenu) window.__releaseWebMenu=reply;
    else if (request.method==='project.commands'&&request.payload.kind==='mobile'&&window.__holdMobileMenu) window.__releaseMobileMenu=reply;
    else if (request.method==='project.menu.resources'&&window.__holdMenuResources) window.__releaseMenuResources=reply;
    else if (request.method==='table.catalog'&&window.__holdTableCatalog) window.__releaseTableCatalog=reply;
    else if (request.method==='templateStudio.save'&&window.__holdStudioSave) window.__releaseStudioSave=reply;
    else if (request.method==='requestTracking.categories'&&request.payload.requestId==='fixture-a'&&window.__holdRequestCategories) window.__releaseRequestCategories=reply;
    else setTimeout(reply,10);
  }};
  window.chrome=window.chrome??{};window.chrome.webview=native;
});
const out='artifacts/webview-ui';mkdirSync(out,{recursive:true});
let checks=0;const check=(value,name)=>{if(!value)throw Error('FAIL '+name);checks++;console.log('PASS '+name);};
const waitForInputValue=async(locator,value)=>{
  for(let attempt=0;attempt<50;attempt++){
    if(await locator.inputValue()===value)return;
    await page.waitForTimeout(100);
  }
  throw Error(`Timed out waiting for input value ${value}`);
};
async function testRequestTracking(){
  await page.getByRole('button',{name:'DEV01',exact:true}).click();
  await page.getByLabel('Người sử dụng',{exact:true}).fill(' DEV02 ');
  await page.getByRole('button',{name:'Đồng bộ',exact:true}).click();
  await page.getByRole('button',{name:'DEV02',exact:true}).waitFor();
  await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
  await page.locator('dialog').waitFor({state:'detached'});
  await page.getByRole('button',{name:'Mở ô lệnh QLYC',exact:true}).click();
  await page.getByRole('dialog',{name:'Lệnh',exact:true}).getByLabel('Nhập lệnh').fill('@@');
  await page.getByRole('button',{name:'Mở',exact:true}).click();
  const requests=page.locator('dialog.request-tracking-modal');
  const assignee=requests.getByLabel('Người xử lý',{exact:true});
  const source=requests.getByRole('button',{name:'Kết nối QLYC',exact:true});
  await waitForInputValue(assignee,'DEV02');
  check(true,'QLYC defaults to the latest assignee entered during project sync');
  check(await source.count()===0,'QLYC has no connection dropdown');
  await assignee.fill('DEV03');
  await requests.getByLabel('Trạng thái',{exact:true}).fill('HT, OK');
  await page.evaluate(()=>{window.__holdRequestCategories=true;});
  await requests.getByRole('button',{name:'Tải dữ liệu',exact:true}).click();
  await requests.getByRole('cell',{name:'Yêu cầu mẫu A',exact:true}).waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='requestTracking.list'&&
    !('targetId' in call.payload)&&call.payload.user==='DEV03'&&call.payload.statuses==='HT, OK'&&!('legacy' in call.payload))),
    'QLYC list uses the edited assignee and its dedicated configuration');

  await page.waitForFunction(()=>typeof window.__releaseRequestCategories==='function');
  await requests.getByRole('cell',{name:'Yêu cầu mẫu B',exact:true}).click();
  await requests.getByText('Thêm báo cáo',{exact:true}).waitFor();
  await page.evaluate(()=>{window.__holdRequestCategories=false;window.__releaseRequestCategories();});
  check(await requests.getByText('Thêm báo cáo',{exact:true}).isVisible()&&
    await requests.getByText('Bổ sung chứng từ',{exact:true}).count()===0,
    'Category follows the selected request even when an earlier request completes late');
  await requests.getByRole('cell',{name:'Yêu cầu mẫu A',exact:true}).click();
  const categoryRow=requests.getByRole('row').filter({hasText:'Bổ sung chứng từ'});
  await categoryRow.waitFor();
  check(await categoryRow.getByRole('checkbox').isChecked()&&await categoryRow.getByRole('checkbox').isDisabled()&&
    await categoryRow.getByRole('cell',{name:'2',exact:true}).isVisible()&&
    await categoryRow.getByRole('cell',{name:'DEV03',exact:true}).isVisible()&&
    await categoryRow.getByRole('cell',{name:'QA01',exact:true}).isVisible(),
    'Category displays the selected flag, quantity, programmer and tester for the current request');
  const decimals=requests.getByRole('checkbox',{name:'Hiển thị phần thập phân',exact:true});
  check(await decimals.count()===0,'Integer display without a decimal toggle');
  await requests.getByRole('button',{name:'Chọn lịch Từ ngày duyệt'}).click();
  const picker=page.locator('.request-calendar');
  const dateBox=await requests.getByRole('textbox',{name:'Từ ngày duyệt',exact:true}).boundingBox();
  const calendarBox=await picker.boundingBox();
  check(Math.abs(calendarBox.y-dateBox.y-dateBox.height-4)<2,'Calendar anchors below the date field');
  await picker.getByLabel('Năm',{exact:true}).fill('2024');
  await picker.getByRole('button',{name:'Tháng',exact:true}).click();
  await page.getByRole('option',{name:'Tháng 2',exact:true}).click();
  await picker.getByRole('button',{name:'29/02/2024'}).click();
  check(await requests.getByRole('textbox',{name:'Từ ngày duyệt',exact:true}).inputValue()==='29/02/2024','Direct month and year navigation');
  check(/^\d{2}\/\d{2}\/\d{4}$/.test(await requests.getByRole('textbox',{name:'Từ ngày duyệt',exact:true}).inputValue()),'Custom calendar format');
  await requests.screenshot({path:out+'/qlyc-category.png',animations:'disabled'});
  await page.setViewportSize({width:375,height:700});
  check(await requests.evaluate(dialog=>dialog.getBoundingClientRect().right<=innerWidth&&
    document.documentElement.scrollWidth<=innerWidth),'QLYC request and category panels fit the 375px viewport');
  await requests.screenshot({path:out+'/qlyc-category-narrow.png',animations:'disabled'});
  await page.setViewportSize({width:375,height:320});
  await categoryRow.scrollIntoViewIfNeeded();
  check(await categoryRow.evaluate(row=>{
    const bounds=row.getBoundingClientRect();
    const body=row.closest('.request-tracking-body');
    return body.scrollTop>0&&bounds.top>=body.getBoundingClientRect().top&&bounds.bottom<=innerHeight;
  }),'Category remains reachable by scrolling the dialog in a short window');
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(()=>{window.__requestCategoryError=true;});
  await requests.getByRole('button',{name:'Tải dữ liệu',exact:true}).click();
  await requests.getByText('Nguồn thử chưa cấu hình Category.',{exact:false}).waitFor();
  check(await requests.getByRole('cell',{name:'Yêu cầu mẫu A',exact:true}).isVisible(),
    'A Category error leaves the request list usable');
  await page.evaluate(()=>{window.__requestCategoryError=false;});
  await requests.getByRole('button',{name:'Tải dữ liệu',exact:true}).click();
  await categoryRow.waitFor();
  check(true,'Reloading the same request retries its Category query');
  const divider=requests.getByRole('slider');
  const bounds=await divider.boundingBox();
  await page.mouse.move(bounds.x+5,bounds.y+30);
  await page.mouse.down();
  await page.mouse.move(bounds.x-120,bounds.y+30,{steps:6});
  await page.mouse.up();
  check((await divider.boundingBox()).x<bounds.x-80,'Dragging resizes the request panels');
  await divider.dblclick();
  const projectHeader=requests.locator('.data-grid thead th').nth(2);
  await projectHeader.click();
  check(await projectHeader.getAttribute('aria-sort')==='ascending','Sort project column');
  await requests.getByRole('button',{name:'Đóng băng đến cột Dự án'}).click();
  check(await requests.locator('.data-grid thead th').nth(2).evaluate(cell=>getComputedStyle(cell).position==='sticky'),
    'QLYC freezes through the project column');
  check(await requests.locator('.request-due').count()===1,'QLYC marks today’s deadline');
  await page.keyboard.press('Control+e');
  const editor=page.getByRole('dialog',{name:/Sửa yêu cầu/});
  await editor.getByRole('button',{name:'Chọn lịch Ngày lập trình dự kiến từ'}).click();
  await page.getByRole('button',{name:'Hôm nay'}).click();
  check(await editor.isVisible(),'Calendar keeps the editor open');
  await editor.getByLabel('Ngày lập trình dự kiến từ',{exact:true}).fill('08/12/2026');
  await editor.getByLabel('Đến ngày',{exact:true}).fill('10/12/2026');
  await editor.getByLabel('Trạng thái yêu cầu').click();
  await page.getByRole('option',{name:/OK.*Test OK/}).click();
  const quantity=editor.getByRole('spinbutton');
  check(await quantity.inputValue()==='2','QLYC editor shows integers');
  await quantity.fill('1.25');
  check(await quantity.evaluate(input=>input.validity.stepMismatch),'QLYC rejects fractional input');
  await quantity.fill('3');
  await editor.getByRole('button',{name:'Lưu thay đổi'}).click();
  await requests.getByText('Đã lưu fixture-a').waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.some(({method,payload})=>method==='requestTracking.save'&&
    payload.schedule.end==='2026-12-10'&&payload.status==='OK'&&payload.original==='HT'&&payload.changes[0].quantity===3)), 'QLYC sends edited status and quantity');
  async function openCard(name) {
    await requests.getByRole('button',{name:'Quay lại',exact:true}).click();
    await page.locator('.command-suggestion').filter({hasText:name}).click();
  }
  await openCard('Xem lỗi');
  await requests.getByText('Lỗi mẫu').waitFor();
  check(await requests.getByLabel('Lập trình',{exact:true}).inputValue()==='DEV02'&&
    await requests.getByLabel('Tester',{exact:true}).inputValue()==='', 'QLYC errors default to sync user and all testers');
  await requests.getByLabel('Tester',{exact:true}).fill('QA02');
  await requests.getByLabel('Dự án',{exact:true}).fill('DA01');
  await requests.getByLabel('Từ ngày OK',{exact:true}).fill('01/12/2026');
  await requests.getByLabel('Đến ngày OK',{exact:true}).fill('18/12/2026');
  await requests.getByRole('button',{name:'Tải dữ liệu'}).click();
  await page.waitForFunction(()=>window.__nativeCalls.some(({method,payload})=>method==='requestTracking.errors'&&
    payload.project==='DA01'&&payload.from==='2026-12-01'&&payload.tester==='QA02'&&payload.user==='DEV02'));

  await openCard('Thống kê');
  const totalRows=requests.locator('.request-department-total');
  const lthoTotal=totalRows.filter({hasText:'Tổng LTHO'});
  await lthoTotal.waitFor();
  const stats=requests.locator('.request-statistics-scroll');
  const colors=()=>stats.evaluate(grid=>Array.from(grid.querySelectorAll(
    '.request-department th, .request-department-total > *, .request-quantity, [data-current-month]'
  ),cell=>getComputedStyle(cell).backgroundColor));
  const originalColors=await colors();
  await stats.locator('.request-name').first().getByRole('button').click();
  await requests.getByRole('button',{name:'Đóng băng đến cột Nhân viên'}).click();
  check(await stats.locator('tbody .request-name').first().evaluate(cell=>getComputedStyle(cell).position==='sticky') &&
    JSON.stringify(await colors())===JSON.stringify(originalColors),'Frozen statistics preserve department, total, quantity and month colors');
  await requests.getByRole('button',{name:'Bỏ đóng băng cột'}).click();
  check(await source.count()===0,'Statistics hides the connection dropdown');
  check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='requestTracking.statistics'&&
    !('targetId' in call.payload)&&!('legacy' in call.payload))),'Statistics uses the same dedicated configuration');
  const numbers=async (row)=>(await row.getByRole('cell').allTextContents())
    .flatMap(value=>/^\s*\d+(?:[.,]\d+)?\s*$/.test(value)?[Number(value.trim().replace(',','.'))]:[]);
  const ltho=await numbers(lthoTotal);
  check(ltho[0]===6&&ltho[1]===3&&ltho[2]===1&&ltho[3]===0&&ltho[24]===7&&ltho[25]===4,
    'Department totals sum request counts and decimal quantities for each month and the year');
  check((await numbers(lthoTotal))[1]===3,'Statistics hides the fractional part of the calculated total');
  await requests.getByRole('button',{name:'Mã bộ phận',exact:true}).click();
  await page.getByRole('option',{name:'Tất cả bộ phận',exact:true}).click();
  const fsdTotal=totalRows.filter({hasText:'Tổng FSD'});
  await fsdTotal.waitFor();
  check(await totalRows.count()===2&&(await numbers(fsdTotal))[1]===7,
    'All departments display exactly one independent subtotal per group');
  await requests.getByRole('checkbox',{name:'Số lượng',exact:true}).uncheck();
  check((await numbers(lthoTotal)).length===14&&(await numbers(lthoTotal))[12]===7,
    'Department totals follow the quantity visibility setting');
  await requests.getByRole('checkbox',{name:'Số yêu cầu',exact:true}).uncheck();
  check((await numbers(lthoTotal)).length===0&&await lthoTotal.isVisible(),
    'A department subtotal remains aligned with the identity columns when both metrics are hidden');
  await requests.getByRole('checkbox',{name:'Số yêu cầu',exact:true}).check();
  await requests.getByRole('checkbox',{name:'Số lượng',exact:true}).check();
  const yearlyQuantity=lthoTotal.getByRole('cell',{name:'4',exact:true}).first();
  await yearlyQuantity.click();
  await page.keyboard.press('Control+c');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='clipboard.write'&&call.payload.text==='4'));
  check(true,'A department subtotal can be selected and copied through the statistics grid');
  await requests.screenshot({path:out+'/qlyc-statistics.png',animations:'disabled'});
  await page.setViewportSize({width:375,height:700});
  check(await requests.evaluate(dialog=>dialog.getBoundingClientRect().right<=innerWidth&&
    document.documentElement.scrollWidth<=innerWidth),'QLYC statistics table scrolls without widening the 375px viewport');
  await requests.screenshot({path:out+'/qlyc-statistics-narrow.png',animations:'disabled'});
  await page.setViewportSize({width:1440,height:1000});
  await requests.getByLabel('Năm',{exact:true}).fill('2025');
  await requests.getByRole('button',{name:'Xem thống kê',exact:true}).click();
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='requestTracking.statistics'&&
    call.payload.year===2025&&!('targetId' in call.payload)&&!('legacy' in call.payload)));
  await requests.getByRole('button',{name:'Quay lại',exact:true}).click();
  await page.getByRole('dialog',{name:'Lệnh',exact:true}).waitFor();
  await page.locator('.command-suggestion').filter({hasText:'QLYC'}).click();
  await requests.getByRole('button',{name:'Tải dữ liệu'}).click();
  await requests.getByRole('button',{name:'Bỏ đóng băng cột'}).waitFor();
  check(await requests.locator('.data-grid thead th').nth(2).evaluate(cell=>getComputedStyle(cell).position==='sticky'),
    'QLYC restores the saved column after reopening');
  await requests.getByRole('button',{name:'Bỏ đóng băng cột'}).click();
}
async function testProfiler(){
  await page.getByRole('button',{name:'SQL Profiler',exact:true}).click();
  const profiler=page.getByRole('tabpanel',{name:'SQL Profiler'});
  check(await profiler.isVisible() && await page.locator('.editor-toolbar').getByRole('tab',{name:'SQL Profiler'}).isVisible()
    && !(await page.locator('dialog[open]').count()),'Profiler opens on the editor toolbar without a dialog');
  await profiler.getByText(/Đang thu thập/).waitFor();
  check(await profiler.getByRole('textbox',{name:'Đường dẫn Profiler'}).inputValue()==='C:\\Fixture\\PROFILER.EXE' &&
    await profiler.getByRole('textbox',{name:'Bộ lọc database'}).inputValue()==='Fixture' &&
    await profiler.locator('input[type=password]').inputValue()==='',
    'Profiler prefills saved executable and database scope without exposing target credentials');
  check(await profiler.getByRole('button',{name:/^(Profiler engine|Lưu trace|Mở trace)$/}).count()===0 &&
    await profiler.getByRole('textbox',{name:'Đường dẫn template'}).count()===0,
    'Profiler hides the engine selector, template field and trace file buttons');
  const executions=await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='sql.execute').length);
  await page.keyboard.press('F5');
  check(await page.evaluate(before=>window.__nativeCalls.filter(c=>c.method==='sql.execute').length===before,executions),'Profiler tab shortcuts do not run the hidden editor query');
  const longProfilerSql=Array.from({length:112},(_,i)=>i===105
    ? "SET @warning = N'phần đầu'\0 + N' phần cuối dòng 106'"
    : `-- dòng ${i+1}`).join('\r\n');
  const normalizedLongProfilerSql=longProfilerSql.replaceAll('\0','');
  await page.evaluate(longSql=>window.__traceBatch.push(...Array.from({length:60},(_,i)=>({time:String(i),event:'Event '+i,database:'Fixture_App',login:'profile',application:i===0?'.Net SqlClient Data Provider':'Fixture.Client',durationMs:1,reads:0,text:i===0?longSql:'SELECT '+i}))),longProfilerSql);
  check(await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='profiler.start').length===1 &&
    window.__nativeCalls.some(c=>c.method==='profiler.start' && c.payload.engine==='auto' &&
      c.payload.useTargetCredentials===false && c.payload.targetId && !Object.hasOwn(c.payload,'password'))),
    'Opening Profiler automatically uses the dedicated login without sending its password through the bridge');
  await page.waitForFunction(()=>document.querySelector('.trace-sql')?.value==='SELECT 59');
  check(await profiler.locator('.trace-sql').evaluate(element=>element.clientHeight>=110),'Profiler SQL area has room for more lines');
  const traceGrid=profiler.locator('.data-grid');
  check(await traceGrid.getByRole('columnheader',{name:'ID',exact:true}).isVisible(),'Profiler displays the ID column');
  check(await traceGrid.evaluate(el=>el.scrollTop>0),'Profiler follows the newest live event');
  await traceGrid.evaluate(el=>el.scrollTop=0);
  const firstTraceCell=traceGrid.locator('[data-grid-row="0"][data-grid-column="1"]');
  const lastTraceCell=traceGrid.locator('[data-grid-row="1"][data-grid-column="2"]');
  await firstTraceCell.waitFor();
  check(await traceGrid.locator('[data-grid-row="0"][data-grid-column="4"]').textContent()==='.Net SqlClient Data Provider',
    'Profiler maps ID to the captured application name');
  const from=await firstTraceCell.boundingBox(),to=await lastTraceCell.boundingBox();
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2);
  await page.mouse.down();await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:8});await page.mouse.up();
  await page.keyboard.press('Control+c');
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='clipboard.write'&&c.payload.text==='Event 0\tFixture_App\r\nEvent 1\tFixture_App'));
  check(await traceGrid.locator('td.grid-selected').count()===4&&!(await traceGrid.getByRole('button',{name:/Sao chép/}).count()),'Profiler drag copies a rectangular TSV range without copy buttons');
  await page.evaluate(()=>window.__traceBatch.push({time:'60',event:'Event 60',database:'Fixture_App',login:'profile',durationMs:1,reads:0,text:'SELECT 60'}));
  await profiler.getByText(/61 sự kiện/).waitFor();
  const selectedLongSql=await profiler.locator('.trace-sql').inputValue();
  check(selectedLongSql.replaceAll('\0','').replaceAll('\r\n','\n')===normalizedLongProfilerSql.replaceAll('\r\n','\n')&&
    await traceGrid.locator('td.grid-selected').count()===4,'Profiler preserves the selected row and range while live events arrive');
  await profiler.getByRole('button',{name:'Sao chép SQL',exact:true}).click();
  await page.waitForFunction(sql=>window.__nativeCalls.some(c=>c.method==='clipboard.write'&&c.payload.text===sql),normalizedLongProfilerSql);
  await profiler.locator('.trace-sql').focus();
  const fullCopiesBefore=await page.evaluate(sql=>window.__nativeCalls.filter(c=>c.method==='clipboard.write'&&c.payload.text===sql).length,normalizedLongProfilerSql);
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Control+c');
  await page.waitForFunction(({sql,before})=>window.__nativeCalls.filter(c=>c.method==='clipboard.write'&&c.payload.text===sql).length>before,
    {sql:normalizedLongProfilerSql,before:fullCopiesBefore});
  check((await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='clipboard.write').at(-1)?.payload.text.split(/\r?\n/).length))===112,
    'Profiler Ctrl+A and Ctrl+C copy all 112 SQL lines across an embedded NUL separator');
  await profiler.locator('.trace-sql').evaluate(el=>el.setSelectionRange(0,6));
  await page.keyboard.press('Control+c');
  await page.waitForFunction(text=>window.__nativeCalls.some(c=>c.method==='clipboard.write'&&c.payload.text===text),normalizedLongProfilerSql.slice(0,6));
  check(true,'Profiler copies full SQL by button and selected text with Ctrl+C');
  await profiler.getByRole('button',{name:'Theo dõi cuối lưới'}).click();
  await page.waitForFunction(()=>document.querySelector('.trace-sql')?.value==='SELECT 60');
  await profiler.getByRole('button',{name:'Dừng',exact:true}).click();
  await profiler.getByText(/Đã dừng/).waitFor();
  await page.evaluate(()=>window.__traceBatch.push({time:'61',event:'Event 61',database:'Fixture_App',login:'profile',durationMs:1,reads:0,text:'SELECT 61'}));
  await profiler.getByRole('button',{name:'Chạy',exact:true}).click();
  await profiler.getByText(/62 sự kiện/).waitFor();
  check(await profiler.locator('.data-grid tbody tr').count()>1 &&
    await profiler.locator('.trace-sql').inputValue()==='SELECT 61' &&
    await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='profiler.start').length===2),
    'Profiler stop and restart appends events without clearing captured data');
  const failedSql="SELECT zczc, N'Nội dung SQL đầy đủ không bị cắt' FROM dbo.dmct WHERE ma_ct = 'PN1'";
  await page.evaluate(sql=>window.__traceBatch.push(
    {sequence:63,time:'2026-11-26T10:49:22.523',event:'User Error Message',database:'Fixture_App',login:'profile',session:'71',durationMs:0,reads:0,severity:16,text:"Invalid column name 'zczc'."},
    {sequence:64,time:'2026-11-26T10:49:22.523',event:'SQL:BatchStarting',database:'Fixture_App',login:'profile',session:'71',durationMs:0,reads:0,text:sql},
  ),failedSql);
  await profiler.getByText(/64 sự kiện/).waitFor();
  const failedCell=traceGrid.locator('td').filter({hasText:failedSql}).last();
  await failedCell.waitFor();
  const failedRow=failedCell.locator('xpath=..');
  const errorRow=failedRow.locator('xpath=following-sibling::tr[1]');
  const debugToggle=profiler.getByRole('button',{name:'Bật Debug SQL',exact:true});
  check(await debugToggle.getAttribute('aria-pressed')==='false' &&
    !(await failedRow.getAttribute('class')??'').includes('profiler-error-source-row') &&
    !(await errorRow.getAttribute('class')??'').includes('profiler-error-message-row'),
    'Profiler leaves error rows uncolored while Debug SQL is off by default');
  await debugToggle.click();
  check((await failedRow.getAttribute('class'))?.includes('profiler-error-source-row') &&
    (await errorRow.getAttribute('class'))?.includes('profiler-error-message-row') &&
    (await errorRow.textContent()).includes("Invalid column name 'zczc'."),
    'Debug SQL gives failed SQL a red background and the following error message red text');
  const copiesBeforeClick=await page.evaluate(sql=>window.__nativeCalls.filter(c=>c.method==='clipboard.write'&&c.payload.text===sql).length,failedSql);
  await failedCell.click();
  await page.waitForTimeout(150);
  check(await page.evaluate(({sql,before})=>window.__nativeCalls.filter(c=>c.method==='clipboard.write'&&c.payload.text===sql).length===before,{sql:failedSql,before:copiesBeforeClick}),
    'A single click selects SQL without copying it');
  await failedCell.dblclick();
  await page.waitForFunction(sql=>window.__nativeCalls.some(c=>c.method==='clipboard.write'&&c.payload.text===sql),failedSql);
  await page.getByText('Đã sao chép SQL.',{exact:true}).waitFor();
  check(await profiler.locator('.trace-sql').inputValue()===failedSql,
    'Double-clicking the SQL cell copies the full statement and shows a success notice');
  await page.getByRole('button',{name:'Đóng thông báo'}).click();
  await profiler.getByRole('button',{name:'Theo dõi cuối lưới'}).click();
  const warningSql='SELECT SUM(nullable_value) FROM dbo.WarningFixture';
  const warningText='Warning: Null value is eliminated by an aggregate or other SET operation.';
  await page.evaluate(({sql,warning})=>window.__traceBatch.push(
    {sequence:65,time:'2026-11-26T11:03:38.300',event:'User Error Message',database:'Fixture_App',login:'profile',session:'72',durationMs:0,reads:0,severity:10,text:warning},
    {sequence:66,time:'2026-11-26T11:03:38.300',event:'SQL:BatchStarting',database:'Fixture_App',login:'profile',session:'72',durationMs:0,reads:0,text:sql},
    {sequence:67,time:'2026-11-26T11:03:38.400',event:'SQL:BatchCompleted',database:'Fixture_App',login:'profile',session:'72',durationMs:1,reads:1,text:sql},
  ),{sql:warningSql,warning:warningText});
  await profiler.getByText(/67 sự kiện/).waitFor();
  const warningRow=traceGrid.locator('tr').filter({hasText:warningText}).last();
  const warningSqlRow=traceGrid.locator('tr').filter({hasText:warningSql}).last();
  await warningRow.waitFor();await warningSqlRow.waitFor();
  check(!(await warningRow.getAttribute('class')??'').includes('profiler-error-') &&
    !(await warningSqlRow.getAttribute('class')??'').includes('profiler-error-'),
    'Profiler keeps severity 10 warnings and their SQL rows out of the red error style');
  await page.screenshot({path:out+'/profiler-tab-dark.png'});
  const stopsBeforeSwitch=await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='profiler.stop').length);
  await page.locator('.document-tabs').getByRole('tab').first().click();
  check(!(await profiler.isVisible())&&await page.evaluate(before=>window.__nativeCalls.filter(c=>c.method==='profiler.stop').length===before,stopsBeforeSwitch),'Switching editor tabs keeps the Profiler session running');
  await page.getByRole('button',{name:'Đóng SQL Profiler'}).click();
  await page.getByRole('tab',{name:'SQL Profiler'}).waitFor({state:'detached'});
  check(await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='profiler.stop')),'Closing the Profiler tab stops the session');
}
async function testMenuEditor(functionRow){
  await page.evaluate(()=>{window.__holdMenuResources=true;});
  await functionRow.focus();await functionRow.press('F3');
  const menuPanel=page.locator('#menu-editor-panel');
  await menuPanel.getByLabel('Main').waitFor();
  check(await menuPanel.getByRole('button',{name:'Lưu',exact:true}).count()===1 &&
    await menuPanel.getByRole('checkbox',{name:'Trạng thái'}).isChecked(),
    'ERP menu has one save action and renders status as a checked checkbox');
  await page.waitForFunction(()=>window.__releaseMenuResources);
  check(await menuPanel.getByText('Đang dò controller và file…',{exact:true}).isVisible() &&
    await menuPanel.getByLabel('Main').isEditable(), 'ERP menu can be edited before resources finish loading');
  await page.evaluate(()=>{window.__holdMenuResources=false;window.__releaseMenuResources();});
  await menuPanel.getByRole('button',{name:'hr.NhanVien',exact:true}).waitFor();
  const resourcePanel=menuPanel.getByRole('tabpanel');
  const dirFile=resourcePanel.getByRole('button',{name:/nhanvien\.xml.*hr\.NhanVien/});
  await dirFile.click({button:'right'});
  await page.getByRole('menuitem',{name:'Mở thư mục chứa file',exact:true}).click();
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='workspace.reveal'&&
    call.payload.path==='C:\\Fixture\\App_Data\\Controllers\\Dir\\nhanvien.xml'));
  await dirFile.focus();
  await dirFile.press('F2');
  const rename=page.getByRole('dialog',{name:'Đổi tên file',exact:true});
  check(await rename.getByRole('textbox',{name:'Tên mới',exact:true}).inputValue()==='nhanvien.xml',
    'ERP Dir rows show the file table, reveal that file and open rename with F2');
  await rename.getByRole('button',{name:'Hủy',exact:true}).click();
  await menuPanel.getByRole('tab',{name:'Grid (1)',exact:true}).click();
  await resourcePanel.getByRole('button',{name:/nhanvien\.f/}).waitFor();
  await menuPanel.getByRole('tab',{name:'Dir (1)',exact:true}).click();

  await menuPanel.getByRole('button',{name:'Thêm mới',exact:true}).click();
  const parentInput=menuPanel.getByLabel(/^Mã cha/);
  const treeInput=menuPanel.getByLabel(/^Mã cây/);
  await waitForInputValue(treeInput,'03.69.44');
  check(await parentInput.inputValue()==='03.69.02' && await treeInput.inputValue()==='03.69.44',
    'New ERP menu keeps the selected parent and increments the final tree-code suffix');
  await menuPanel.getByRole('button',{name:'Tải lại',exact:true}).click();
  await waitForInputValue(treeInput,'03.69.43');
  await menuPanel.getByRole('button',{name:'hr.NhanVien',exact:true}).waitFor();
  await menuPanel.screenshot({path:out+'/erp-menu-editor.png'});
  const shell=menuPanel.locator('.menu-editor-shell');
  await shell.evaluate(element=>{element.style.width='375px';});
  check(await shell.locator('.menu-editor-body').evaluate(element=>element.scrollWidth===element.clientWidth),
    'ERP menu form and resources fit a 375 px work area');
  await shell.evaluate(element=>{element.style.removeProperty('width');});
  await menuPanel.getByRole('button',{name:'Loại',exact:true}).click();
  await page.getByRole('option',{name:'V',exact:true}).click();
  check(await menuPanel.getByText('Có thay đổi chưa lưu',{exact:true}).isVisible(),
    'ERP menu shows changes in the inspection panel');
  await menuPanel.getByRole('button',{name:'hr.NhanVien',exact:true}).click();
  await page.waitForFunction(()=>['table.metadata','table.view'].every(method=>window.__nativeCalls.some(c=>
    c.method===method&&c.payload.targetId==='project-app'&&c.payload.schema==='hr'&&c.payload.table==='NhanVien')));
  check(true,'ERP menu opens the selected Dir table structure and data on the App target');
  await page.getByRole('button',{name:/^Đóng .*NhanVien/}).click();
  await page.locator('#menu-editor-tab').click();
  await menuPanel.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.getByRole('dialog',{name:'Bỏ thay đổi menu?'}).getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
}
async function testTableRefreshAndNotice(){
  await page.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.locator('[data-ready=true]').waitFor();
  await page.getByRole('button',{name:'SQL mới',exact:true}).click();
  await page.getByRole('button',{name:'Kết nối SQL',exact:true}).click();
  await page.getByRole('textbox',{name:'Server',exact:true}).fill('.');
  await page.getByRole('textbox',{name:'Database',exact:true}).fill('Fixture_App');
  await page.getByRole('button',{name:'Kết nối',exact:true}).click();
  await page.locator('dialog').waitFor({state:'detached'});
  const sqlTab=page.locator('.document-tabs').getByRole('tab',{selected:true});
  const sqlTabName=await sqlTab.getAttribute('aria-label') ?? await sqlTab.textContent();
  const sqlDocument=page.locator('.document-tabs').getByRole('tab',{name:sqlTabName.trim(),exact:true});
  await page.locator('.monaco-editor').first().click({position:{x:160,y:35}});
  await page.keyboard.insertText('CREATE TABLE dbo.BangMoiFixture (code int);');
  await page.keyboard.press('Control+Shift+t');
  const firstTableTab=page.getByRole('tab',{name:/^Cấu trúc và dữ liệu(?: ·.*)?$/});
  await firstTableTab.waitFor();
  const tablePanel=page.locator('#'+await firstTableTab.getAttribute('aria-controls'));
  const tableInput=tablePanel.getByRole('combobox',{name:'FROM',exact:true});
  await tableInput.fill('DanhMuc');
  await tablePanel.getByRole('option',{name:'DanhMuc',exact:true}).click();
  await tablePanel.locator('.data-grid td[title="1"]').waitFor();
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='table.catalog'));
  await sqlDocument.click();
  await page.getByRole('button',{name:'Chạy SQL',exact:true}).click();
  await page.waitForFunction(()=>!!window.__createdTableTarget);
  await firstTableTab.click();
  await tableInput.fill('BangMoiFixture');
  await tablePanel.getByRole('option',{name:'BangMoiFixture',exact:true}).click();
  await tablePanel.locator('.data-grid td[title="1"]').waitFor();
  await tablePanel.getByRole('button',{name:'Chọn tất cả',exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelector('.profiler-panel:not([hidden]) .table-column-panel-actions button:enabled'));
  check(await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='table.view' && c.payload.table==='BangMoiFixture').length===1 &&
    window.__nativeCalls.filter(c=>c.method==='table.catalog').length>=2 &&
    window.__nativeCalls.some(c=>c.method==='table.metadata' && c.payload.table==='BangMoiFixture')),
    'A new table appears after running SQL and keeps its first data snapshot');
  const dataGrid=tablePanel.locator('.table-data-grid');
  const codeCell=dataGrid.locator('td[data-table-cell="0:0"]');
  const labelCell=dataGrid.locator('td[data-table-cell="0:1"]');
  const deleteDialog=page.getByRole('dialog',{name:'Xóa dữ liệu',exact:true});
  const deleteCount=()=>page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='table.writeBatch' &&
    call.payload.rows.some(row=>row.mode==='delete')).length);
  const beforeDelete=await deleteCount();
  await codeCell.click();
  await page.keyboard.press('F8');
  await deleteDialog.waitFor();
  await page.keyboard.press('Escape');
  await deleteDialog.waitFor({state:'detached'});
  check(await deleteCount()===beforeDelete,'Escape cancels F8 deletion');
  await codeCell.click();
  await page.keyboard.press('F8');
  await deleteDialog.waitFor();
  await page.keyboard.press('Enter');
  await page.getByText('Đã xóa 1 dòng.',{exact:true}).waitFor();
  check(await deleteCount()===beforeDelete+1,'Enter confirms F8 deletion exactly once');
  await dataGrid.evaluate(element=>{
    Object.assign(element.style,{flex:'0 0 260px',maxWidth:'260px'});
    element.querySelector('table').style.width='620px';
  });
  await codeCell.click();
  await page.getByRole('button',{name:'Tập lệnh',exact:true}).click();
  await page.getByRole('menuitemcheckbox',{name:'Đóng băng đến cột code',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.table-data-grid')?.getAttribute('data-frozen-through')==='code');
  const codeHeader=dataGrid.locator('thead th[data-table-column="code"]');
  const labelHeader=dataGrid.locator('thead th[data-table-column="label"]');
  const beforeScroll=await Promise.all([codeHeader,labelHeader].map(locator=>locator.evaluate(element=>element.getBoundingClientRect().left)));
  await dataGrid.evaluate(element=>{element.scrollLeft=180;});
  await page.waitForTimeout(80);
  const afterScroll=await Promise.all([codeHeader,labelHeader].map(locator=>locator.evaluate(element=>element.getBoundingClientRect().left)));
  check(await codeHeader.evaluate(element=>getComputedStyle(element).position==='sticky') &&
    Math.abs(beforeScroll[0]-afterScroll[0])<2 && beforeScroll[1]-afterScroll[1]>80,
    'Toolbar action freezes every column through the active column while later columns scroll');
  await page.getByRole('button',{name:'Tập lệnh',exact:true}).click();
  await page.getByRole('menuitemcheckbox',{name:'Bỏ đóng băng cột',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.table-data-grid')?.hasAttribute('data-frozen-through'));
  check(await codeHeader.evaluate(element=>getComputedStyle(element).position!=='sticky'),
    'Selecting the toolbar action again removes frozen columns');
  await dataGrid.evaluate(element=>{element.scrollLeft=0;});
  await labelCell.click({button:'right',position:{x:8,y:8}});
  const scriptMenu=page.getByRole('menu',{name:'Loại lệnh SQL'});
  await scriptMenu.waitFor();
  check(await scriptMenu.locator('[role="menuitem"], [role="menuitemcheckbox"]').count()===5 &&
    await scriptMenu.getByRole('menuitemcheckbox',{name:'Đóng băng đến cột label',exact:true}).isVisible() &&
    await scriptMenu.getByRole('menuitem',{name:'Thêm key vào SQL Data'}).isVisible() &&
    await scriptMenu.getByRole('menuitem',{name:'Tạo lệnh tạo bảng',exact:true}).isVisible() &&
    await scriptMenu.getByRole('menuitem',{name:'Tạo lệnh INSERT cho kết quả hiện tại'}).isVisible() &&
    await scriptMenu.getByRole('menuitem',{name:'Tạo lệnh xóa bảng',exact:true}).isVisible(),
    'Right click on a cell opens freeze together with every SQL script command');
  await scriptMenu.getByRole('menuitemcheckbox',{name:'Đóng băng đến cột label',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.table-data-grid')?.getAttribute('data-frozen-through')==='label');
  await page.waitForFunction(()=>['code','label'].every(name=>{
    const header=document.querySelector(`.table-data-grid thead th[data-table-column="${name}"]`);
    return header&&getComputedStyle(header).position==='sticky';
  }));
  check(await codeHeader.evaluate(element=>getComputedStyle(element).position==='sticky') &&
    await labelHeader.evaluate(element=>getComputedStyle(element).position==='sticky'),
    'Context action freezes all columns from the first through the pointed column');
  await codeCell.click({button:'right',position:{x:8,y:8}});
  await page.getByRole('menuitemcheckbox',{name:'Bỏ đóng băng cột',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('.table-data-grid')?.hasAttribute('data-frozen-through'));
  await dataGrid.evaluate(element=>{
    element.style.removeProperty('flex');element.style.removeProperty('max-width');
    element.querySelector('table').style.removeProperty('width');
  });

  await page.evaluate(()=>{window.__pagedTable=true;});
  await tablePanel.getByRole('button',{name:'Chạy',exact:true}).click();
  const grid=tablePanel.locator('.table-data-grid');
  const next=tablePanel.getByRole('button',{name:'Trang sau',exact:true});
  const previous=tablePanel.getByRole('button',{name:'Trang trước',exact:true});
  await tablePanel.getByText('Dòng 1–200',{exact:true}).waitFor();
  check(await grid.locator('.table-data-row').count()<60,'Table inspection mounts only the visible row window');
  await grid.evaluate(element=>{element.scrollTop=element.scrollHeight;});
  await grid.locator('td[title="200"]').waitFor();
  await page.screenshot({path:out+'/table-paged.png',animations:'disabled'});
  for(let index=1;index<=6;index++){
    await next.click();
    await tablePanel.getByText('Trang '+(index+1),{exact:true}).waitFor();
  }
  await grid.locator('td[title="1201"]').waitFor();
  check(await next.isDisabled(),'Table inspection reaches the last row beyond 1000');
  await previous.click();
  await grid.locator('td[title="1001"]').waitFor();
  await grid.locator('[data-table-cell="0:1"]').dblclick();
  await grid.locator('[data-edit-cell="0:1"]').fill('Bản sửa đang chờ');
  check(await next.isDisabled() && await previous.isDisabled(),'Paging protects unsaved cell edits');
  await grid.locator('[data-edit-cell="0:1"]').press('Escape');
  await next.click();
  await grid.locator('td[title="1201"]').waitFor();
  await page.getByRole('button',{name:'Ẩn không gian dự án',exact:true}).click();
  await page.setViewportSize({width:375,height:600});
  const pagination=tablePanel.getByRole('navigation',{name:'Phân trang dữ liệu bảng'});
  await pagination.scrollIntoViewIfNeeded();
  check(await pagination.evaluate(element=>{
    const {left,right,top,bottom}=element.getBoundingClientRect();
    const grid=element.closest('.table-inspection-content').querySelector('.table-data-grid');
    return left>=0 && right<=innerWidth && top>=0 && bottom<=innerHeight && grid.clientHeight>=120;
  }),'Paging controls fit within a narrow workbench');
  await page.screenshot({path:out+'/table-paged-narrow.png',animations:'disabled'});
  await page.setViewportSize({width:1440,height:1000});

  await sqlDocument.click();
  const workbenchTop=await page.locator('.workbench').evaluate(el=>el.getBoundingClientRect().top);
  await page.evaluate(()=>{window.__failSql=true;});
  await page.getByRole('button',{name:'Chạy SQL',exact:true}).click();
  const sqlError=page.locator('#results-panel .messages-error').getByText('Lỗi SQL fixture',{exact:true});
  await sqlError.waitFor();
  check(await page.locator('.workbench').evaluate(el=>el.getBoundingClientRect().top)===workbenchTop,
    'SQL errors open Messages without moving the workbench');
  await page.screenshot({path:out+'/sql-error-messages.png',animations:'disabled'});
  await page.setViewportSize({width:375,height:600});
  check(await sqlError.evaluate(el=>{
    const {left,right}=el.getBoundingClientRect();
    return left>=0 && right<=innerWidth;
  }),'SQL Messages fit within a 375px workbench');
  await page.setViewportSize({width:1440,height:1000});
  await page.keyboard.press('Control+Shift+f');
  const search=page.getByRole('searchbox',{name:'Nội dung tìm'});
  await search.fill('needle');
  const searchResults=page.locator('#project-sidebar');
  await searchResults.getByText('Nhập tên file hoặc nội dung rồi bấm Tìm.',{exact:true}).waitFor();
  const scopeButton=searchResults.getByRole('button',{name:'Phạm vi tìm kiếm'});
  check((await scopeButton.textContent()).includes('Toàn dự án'),'Search defaults to the whole project');
  await scopeButton.click();
  await page.getByRole('option',{name:'Dashboard',exact:true}).waitFor();
  check(await page.getByRole('option',{name:'Template',exact:true}).count()===0 &&
    await page.getByRole('option',{name:'About.xml',exact:true}).count()===0,
    'Search offers first-level controller folders even without opening a function');
  await page.screenshot({path:out+'/controller-search-scope.png',animations:'disabled'});
  await page.getByRole('option',{name:'Filter',exact:true}).click();
  check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='workspace.search')),
    'Opening and selecting the scope do not submit the search form');
  await page.evaluate(()=>window.__holdSearchResults=true);
  await search.press('Enter');
  await searchResults.getByRole('button',{name:/fixture\.xml:2/}).waitFor();
  check(await searchResults.getByRole('button',{name:'Dừng',exact:true}).isVisible(),
    'Sidebar displays streamed results before search completes');
  const branch = searchResults.locator('details').filter({has:page.locator('summary').getByText('App_Data',{exact:true})}).first();
  check(await branch.getByText('Controllers',{exact:true}).isVisible() &&
    await branch.getByText('Filter',{exact:true}).isVisible() &&
    await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='workspace.search' && call.payload.path==='C:\\Fixture\\App_Data\\Controllers\\Filter')),
    'Folder scope searches Filter and keeps the directory hierarchy');
  await page.evaluate(()=>{window.__holdSearchResults=false;window.__releaseSearchResults();});
  await searchResults.getByText('1 tệp khớp',{exact:true}).waitFor();
  await page.screenshot({path:out+'/workspace-content-search.png',animations:'disabled'});
  await page.setViewportSize({width:375,height:600});
  check(await search.evaluate(element=>element.getBoundingClientRect().right<=innerWidth),
    'Live content search fits in the sidebar at 375px');
  await searchResults.getByRole('button',{name:'Xóa nội dung tìm',exact:true}).click();
  await searchResults.getByText('Nhập tên file hoặc nội dung rồi bấm Tìm.',{exact:true}).waitFor();
}
try{
  const testUrl=new URL(process.env.LSCODE_UI_URL??'http://127.0.0.1:4173');
  if(process.argv.includes('--entity-peek-regression'))testUrl.searchParams.set('entityFixture','1');
  if(process.argv.includes('--request-tracking-regression'))testUrl.searchParams.set('requestFixture','1');
  if(process.argv.includes('--ghost-text-regression'))testUrl.searchParams.set('ghostFixture','1');
  if(process.argv.includes('--studio-kinds-regression'))testUrl.searchParams.set('studioKindsFixture','1');
  if(process.argv.includes('--editor-goto-regression'))testUrl.searchParams.set('gotoFixture','1');
  const workspaceLayoutRegression=process.argv.includes('--workspace-layout-regression');
  if(workspaceLayoutRegression)testUrl.searchParams.set('workspaceLayoutFixture','1');
  const flowRegression=process.argv.includes('--welcome-flow-regression');
  const updateRegression=process.argv.includes('--update-regression');
  const settingsRegression=process.argv.includes('--settings-regression');
  const recoveryRegression=process.argv.includes('--recovery-regression');
  if(flowRegression)testUrl.searchParams.set('startupFlowFixture','1');
  if(process.argv.includes('--christmas-theme-regression'))testUrl.searchParams.set('christmasFixture','1');
  if(process.argv.includes('--staged-source-regression'))testUrl.searchParams.set('stagedSourceFixture','1');
  if(process.argv.includes('--controller-copy-regression'))testUrl.searchParams.set('copyFixture','1');
  await page.goto(testUrl.toString());
  if(settingsRegression){
    await page.setViewportSize({width:1440,height:920});
    await page.getByRole('dialog',{name:'Dự án của bạn'}).getByRole('button',{name:'Đóng',exact:true}).click();
    await page.locator('[data-ready=true]').waitFor();
    const opener=page.getByRole('button',{name:'Cài đặt',exact:true});
    const dialog=page.getByRole('dialog',{name:'Cài đặt không gian làm việc',exact:true});
    const save=dialog.getByRole('button',{name:'Lưu thay đổi',exact:true});
    const openSection=name=>dialog.getByRole('button',{name,exact:true}).click();
    const theme=name=>dialog.getByRole('radio',{name:({Light:'Sáng',Dark:'Tối'})[name]??name,exact:true});
    const confirm=page.getByRole('dialog',{name:'Bỏ thay đổi cài đặt?',exact:true});
    const readTheme=()=>page.evaluate(()=>document.documentElement.dataset.theme);
    const originalTheme=await readTheme();
    const draftTheme=originalTheme==='Dark'?'Light':'Dark';
    const settingsSaveCount=()=>page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='settings.save').length);
    const initialSaves=await settingsSaveCount();
    await opener.focus();
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    check(await dialog.getByRole('button',{name:'Giao diện',exact:true}).getAttribute('aria-current')==='page',
      'Settings opened with the keyboard defaults to Appearance');
    check(await dialog.getByRole('radio').count()===4,'Appearance exposes four named theme radios');
    await theme(draftTheme).focus();
    await page.keyboard.press('Space');
    check(await theme(draftTheme).isChecked() && await readTheme()===originalTheme,
      'Keyboard selects a theme draft without changing the IDE');
    await openSection('Trình soạn thảo');
    const speed=dialog.getByRole('button',{name:'Tốc độ cuộn chuột',exact:true});
    await speed.click();
    await page.getByRole('option',{name:'3×',exact:true}).click();
    await openSection('Giao diện');
    check(await theme(draftTheme).isChecked()&&await settingsSaveCount()===initialSaves,
      'Draft survives category changes without saving');
    await page.keyboard.press('Escape');
    await confirm.getByRole('button',{name:'Tiếp tục chỉnh',exact:true}).click();
    check(await dialog.isVisible() && await theme(draftTheme).isChecked(),
      'Escape opens confirmation and continuing preserves the draft');
    await page.evaluate(()=>{window.__settingsSaveError=true;});
    await save.click();
    await dialog.getByText('Lỗi lưu cài đặt giả lập',{exact:false}).waitFor();
    check(await theme(draftTheme).isChecked()&&await readTheme()===originalTheme,
      'Failed save retains the draft and the live IDE theme');
    await page.evaluate(()=>{window.__settingsSaveError=false;});
    await save.click();
    await dialog.waitFor({state:'detached'});
    await page.waitForFunction(value=>document.documentElement.dataset.theme===value,draftTheme);
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='settings.save').at(-1)
      ?.payload.settings.editorMouseWheelScrollSensitivity===3),
      'Retry saves edits from multiple categories');
    await page.waitForFunction(element=>element===document.activeElement,await opener.elementHandle());
    check(await opener.evaluate(element=>element===document.activeElement),'Settings returns focus to its opener');
    await opener.click();
    check(await theme(draftTheme).isChecked(),'Reopening shows the saved theme');
    await openSection('Phím tắt');
    await dialog.getByRole('textbox',{name:'Tạo file SQL phím 1',exact:true}).press('Control+o');
    await save.click();
    await dialog.getByText(/Phím Ctrl\+O trùng/).waitFor();
    check(await settingsSaveCount()===initialSaves+2,'Duplicate shortcut blocks writes to the native store');
    await dialog.getByRole('textbox',{name:'Tạo file SQL phím 1',exact:true}).press('Escape');
    await confirm.getByRole('button',{name:'Tiếp tục chỉnh',exact:true}).click();
    check(await dialog.getByRole('textbox',{name:'Tạo file SQL phím 1',exact:true}).inputValue()==='Ctrl+O',
      'Escape confirms discard without changing the captured shortcut');
    await dialog.getByRole('button',{name:'Đóng',exact:true}).click();
    await confirm.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
    await dialog.waitFor({state:'detached'});
    await opener.click();
    await theme(originalTheme).click();
    await page.evaluate(()=>window.__emitNativeEvent({type:'window.closing'}));
    await confirm.getByRole('button',{name:'Tiếp tục chỉnh',exact:true}).click();
    check(await theme(originalTheme).isChecked() && await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='window.close')),
      'Native close respects the settings draft and continuing does not close the IDE');
    await dialog.getByRole('button',{name:'Hủy',exact:true}).click();
    await confirm.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
    await dialog.waitFor({state:'detached'});
    check(await readTheme()===draftTheme&&await settingsSaveCount()===initialSaves+2,
      'Explicit discard closes without writing the draft');
    await opener.click();
    await page.screenshot({path:out+'/settings-1440.png',animations:'disabled'});
    await page.setViewportSize({width:1024,height:768});
    await page.screenshot({path:out+'/settings-1024.png',animations:'disabled'});
    const chooser=dialog.getByRole('combobox',{name:'Nhóm cài đặt',exact:true});
    for(const [width,height] of [[480,480],[375,640]]){
      await page.setViewportSize({width,height});
      await chooser.selectOption({label:'SQL và công cụ'});
      await dialog.getByRole('button',{name:'Chọn PROFILER.EXE',exact:true}).waitFor();
      const footerBox=await save.boundingBox();
      check(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth+1)&&footerBox&&
        footerBox.y+footerBox.height<=height&&footerBox.x+footerBox.width<=width,
        'Narrow settings keeps its category chooser and save button inside '+width+'px');
      await page.screenshot({path:out+'/settings-'+width+'.png',animations:'disabled'});
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    await opener.click();
    await page.waitForFunction(element=>document.activeElement===element,await chooser.elementHandle());
    await chooser.selectOption({label:'SQL và công cụ'});
    await dialog.getByRole('button',{name:'Chọn PROFILER.EXE',exact:true}).click();
    const profilerPath=dialog.getByLabel('SQL Profiler (PROFILER.EXE)');
    await page.waitForFunction(element=>element.value==='C:\\CustomSSMS\\PROFILER.EXE',await profilerPath.elementHandle());
    await save.click();
    await dialog.waitFor({state:'detached'});
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='settings.save' &&
      call.payload.settings.profiler18Path==='C:\\CustomSSMS\\PROFILER.EXE')),
      'Compact Settings focuses the category chooser and saves the selected Profiler executable');
    check(errors.length===0,'Settings regression has no uncaught browser errors');
  }else if(recoveryRegression){
    await page.locator('.project-row').first().waitFor();
    await page.getByRole('button',{name:'Đóng',exact:true}).click();
    await page.locator('[data-ready=true]').waitFor();
    await page.waitForTimeout(8200);
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='recovery.save')),
      'Clean idle session does not send an empty autosave');
    await page.evaluate(()=>{window.__holdDocumentCheck=true;});
    await page.keyboard.press('Control+o');
    await page.getByRole('tab',{name:'fixture.xml',exact:true}).waitFor();
    await page.waitForFunction(()=>typeof window.__releaseDocumentCheck==='function');
    await page.waitForTimeout(4100);
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='document.changed').length===1),
      'A held source check does not queue additional checks');
    await page.waitForFunction(()=>{
      const check=window.__nativeCalls.find(call=>call.method==='document.changed');
      return window.__nativeCalls.some(call=>call.method==='operation.cancel'&&call.payload.requestId===check.requestId);
    });
    check(await page.getByText('Thao tác quá thời gian chờ. Vui lòng thử lại.',{exact:true}).count()===0,
      'Background source timeout does not display a workbench error');
    await page.evaluate(()=>{window.__holdDocumentCheck=false;window.__releaseDocumentCheck();});
    await page.locator('.monaco-editor').first().click({position:{x:110,y:25}});
    await page.keyboard.press('Control+End');
    await page.keyboard.insertText('<!-- recovery_fixture -->');
    const checksBeforeBlur=await page.evaluate(()=>{
      window.__emitNativeEvent({type:'window.activity',active:false});
      return window.__nativeCalls.filter(call=>call.method==='document.changed').length;
    });
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='recovery.save'));
    check(await page.evaluate(before=>window.__nativeCalls.filter(call=>call.method==='document.changed').length===before,checksBeforeBlur),
      'An inactive Windows host pauses source checks while continuing to autosave drafts');
    await page.evaluate(()=>window.__emitNativeEvent({type:'window.activity',active:true}));
    await page.waitForFunction(before=>window.__nativeCalls.filter(call=>call.method==='document.changed').length>before,checksBeforeBlur);
    await page.waitForTimeout(8200);
    check(await page.evaluate(()=>{
      const writes=window.__nativeCalls.filter(call=>call.method==='recovery.save');
      return writes.length===1&&writes[0].payload.documents[0].text.includes('recovery_fixture');
    }), 'Unchanged draft is sent only once');
    await page.evaluate(()=>{window.__holdRecoverySave=true;});
    await page.keyboard.insertText('<!-- changed -->');
    await page.waitForFunction(()=>typeof window.__releaseRecoverySave==='function');
    await page.waitForTimeout(8200);
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='recovery.save').length===2),
      'Slow recovery save does not queue more saves');
    await page.getByRole('button',{name:'Đóng cửa sổ',exact:true}).click();
    await page.getByRole('button',{name:'Đóng không lưu',exact:true}).click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='window.close'));
    check(await page.evaluate(()=>{
      const writes=window.__nativeCalls.filter(call=>call.method==='recovery.save');
      return writes.length===3&&writes.at(-1).payload.documents.length===0;
    }), 'Closing after a recovery timeout clears only the current session and proceeds');
    if(errors.length)console.error(errors.join('\n'));
    check(errors.length===0,'No uncaught browser errors');
  } else if(updateRegression){
    await page.locator('.project-row').first().waitFor();
    await page.getByRole('button',{name:'Đóng',exact:true}).click();
    await page.locator('[data-ready=true]').waitFor();
    await page.getByRole('button',{name:'SQL mới',exact:true}).click();
    await page.locator('.monaco-editor').first().click({position:{x:110,y:25}});
    await page.keyboard.insertText('SELECT 71 AS update_fixture;');
    const settings=page.getByRole('button',{name:'Cài đặt',exact:true});
    await settings.click();
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='update.check')),
      'Opening LSCode Settings does not check GitHub in the background');
    await page.getByRole('button',{name:'Cập nhật',exact:true}).click();
    const update=page.getByRole('region',{name:'Cập nhật',exact:true}).getByRole('button',{name:'Cập nhật',exact:true});
    await page.evaluate(()=>{window.__holdUpdateCheck=true;});
    await update.click({timeout:3000});
    await page.getByText('Đang kiểm tra bản cập nhật…',{exact:true}).waitFor({timeout:1000});
    check(await update.isDisabled(),'Update shows its checking state while the network request is pending');
    await page.evaluate(()=>{window.__holdUpdateCheck=false;window.__releaseUpdateCheck();});
    await page.getByText(/đã.*mới nhất/i).waitFor({timeout:3000});
    check(!(await page.getByRole('button',{name:'Cài đặt và khởi động lại'}).isVisible()),
      'An up-to-date device cannot request installation');
    await page.evaluate(()=>{window.__updateNetworkError=true;});
    await update.click({timeout:3000});
    await page.getByText(/lỗi mạng giả lập/i).waitFor({timeout:3000});
    const retryUpdate=page.getByRole('button',{name:'Thử lại cập nhật',exact:true});
    check(await retryUpdate.isEnabled(),'A failed update check can be retried');
    await page.evaluate(()=>{window.__updateNetworkError=false;window.__updateHotfix=true;});
    await retryUpdate.click({timeout:3000});
    await page.getByText('Phiên bản đang dùng 1.1.9 (bản dựng 1)',{exact:true}).waitFor({timeout:3000});
    await page.getByText('Có phiên bản 1.1.9 (bản dựng 2).',{exact:true}).waitFor({timeout:3000});
    const install=page.getByRole('button',{name:'Cài đặt và khởi động lại'});
    await install.waitFor({timeout:3000});
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='update.prepare'||call.method==='window.close')),
      'Finding a release does not install it before explicit confirmation');
    await page.getByRole('button',{name:'Giao diện',exact:true}).click();
    await page.getByRole('radio',{name:'Tối',exact:true}).click();
    await page.getByRole('button',{name:'Cập nhật',exact:true}).click();
    await install.click();
    const discardSettings=page.getByRole('dialog',{name:'Bỏ thay đổi cài đặt?'});
    await discardSettings.getByRole('button',{name:'Tiếp tục chỉnh',exact:true}).click();
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='update.prepare')),
      'Continuing a settings draft does not prepare the update');
    await install.click();
    await discardSettings.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
    const unsaved=page.getByRole('dialog',{name:'Lưu thay đổi trước khi đóng?'});
    await unsaved.getByRole('button',{name:'Hủy',exact:true}).click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='update.cancel'));
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='window.close')),
      'Cancelling the unsaved-file prompt leaves LSCode open');
    await install.click();
    await unsaved.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='window.close'));
    check(await page.evaluate(()=>{
      const prepare=window.__nativeCalls.findLastIndex(call=>call.method==='update.prepare');
      const save=window.__nativeCalls.findIndex(call=>call.method==='document.save'&&call.payload.text.includes('update_fixture'));
      const close=window.__nativeCalls.findIndex(call=>call.method==='window.close');
      return prepare>=0&&save>prepare&&close>save;
    }),'Confirmed update prepares the package and saves the document before requesting application close');
  }else if(flowRegression){
    const startup=page.locator('.startup-splash .welcome-flow');
    await startup.waitFor();
    await page.waitForFunction(()=>typeof window.__releaseStartupFlow==='function');
    const initial=await startup.evaluate(element=>element.toDataURL());
    await page.mouse.move(520,400);
    await page.mouse.move(1030,650,{steps:20});
    await page.waitForFunction(initial=>document.querySelector('.startup-splash canvas').toDataURL()!==initial,initial);
    await page.screenshot({path:out+'/startup-flow.png'});
    await page.evaluate(()=>window.__releaseStartupFlow());
    await startup.waitFor({state:'detached'});
    check(true,'Startup particles respond before the project picker and unmount after bootstrap');
  }
  if(updateRegression){
    check(errors.length===0,'No uncaught browser errors during update');
  }else if(!recoveryRegression&&!settingsRegression){
  await page.getByRole('dialog',{name:'Dự án của bạn'}).waitFor();check(true,'Project picker opens before workbench');
  if(flowRegression){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    const canvas=page.locator('.welcome-flow');
    const welcome=page.locator('.welcome');
    await canvas.waitFor();
    const pixels=()=>canvas.evaluate(element=>element.toDataURL());
    const start=await pixels();
    const area=await welcome.boundingBox();
    const move=()=>page.mouse.move(area.x+area.width*.81,area.y+area.height*.65,{steps:10});
    await page.mouse.move(area.x+area.width*.6,area.y+area.height*.35);
    await move();
    await page.waitForFunction(start=>document.querySelector('.welcome-flow').toDataURL()!==start,start);
    await page.screenshot({path:out+'/welcome-flow.png'});
    await page.waitForFunction(start=>document.querySelector('.welcome-flow').toDataURL()===start,start);
    check(true,'Welcome particles react to movement and settle back to the idle field');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.mouse.move(area.x+area.width*.6,area.y+area.height*.35);
    await move();
    check(await pixels()===start,'Reduced motion keeps welcome particles still');
    await page.setViewportSize({width:375,height:800});
    await page.getByRole('button',{name:'Ẩn không gian dự án',exact:true}).click();
    check(await canvas.evaluate(el=>el.getBoundingClientRect().right<=innerWidth),'Welcome flow fits at 375px');
    await page.screenshot({path:out+'/welcome-flow-narrow.png'});
    await page.setViewportSize({width:1440,height:1000});
    const openSettings=()=>page.getByRole('button',{name:'Cài đặt',exact:true}).click();
    const particles=page.getByRole('checkbox',{name:'Hiệu ứng hạt'});
    const saveSettings=()=>page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await openSettings();
    check(await particles.isChecked(),'Existing settings enable particle effects by default');
    await particles.uncheck();
    await saveSettings();
    await canvas.waitFor({state:'detached'});
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='settings.save' &&
      call.payload.settings.particleEffectsEnabled===false)),'Turning off particles removes the canvas and saves the preference');
    await openSettings();
    await particles.check();
    await saveSettings();
    await canvas.waitFor();
    await welcome.getByRole('button',{name:'SQL mới',exact:true}).click();
    await canvas.waitFor({state:'detached'});
    check(errors.length===0,'Opening an editor removes the welcome effect without browser errors');
  } else if(process.argv.includes('--christmas-theme-regression')){
    check(await page.evaluate(()=>document.documentElement.dataset.theme==='Christmas'),'Project picker uses the saved theme during startup');
    await page.evaluate(()=>{
      window.__bootThemes=[];
      const observer=new MutationObserver(()=>window.__bootThemes.push(document.documentElement.dataset.theme));
      observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    });
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('[data-ready=true]').waitFor();
    const winterWelcome=page.locator('.welcome');
    const snowfall=winterWelcome.locator('.christmas-snow');
    const flake=snowfall.locator('i').first();
    const artwork=winterWelcome.locator('.christmas-scene');
    const festiveLight=page.locator('.topbar .christmas-lights i').first();
    const village=page.locator('.statusbar .christmas-status-scene');
    const sleigh=village.locator('.christmas-sleigh');
    check(await artwork.evaluate(async scene=>{
      const pieces=[...scene.querySelectorAll('svg > image')];
      if(pieces.length!==3 || pieces.some(piece=>!piece.getAttribute('clip-path'))) return false;
      const image=new Image();
      image.src=pieces[0].getAttribute('href');
      await image.decode();
      return image.naturalWidth===900 && image.naturalHeight===1600;
    }) && await festiveLight.isVisible() &&
      await page.locator('.topbar .christmas-hat').isVisible(),
    'Christmas uses three masked pieces of the original art, plus neon lights and Santa hat');
    check(await flake.evaluate(el=>el.textContent.includes('❅') && el.getAnimations().length>0) &&
      await festiveLight.evaluate(el=>el.getAnimations().length>0),
      'Snowflakes and neon lights animate when effects are enabled');
    check(await village.locator('.christmas-village svg > image[clip-path]').count()===3 &&
      await sleigh.evaluate(el=>el.getAnimations().length>0 && el.querySelector('image[clip-path]')!==null),
      'Original house and sleigh artwork appears as clipped elements in the status bar');
    await page.evaluate(()=>{
      Object.defineProperty(document,'hasFocus',{configurable:true,value:()=>false});
      window.dispatchEvent(new Event('blur'));
    });
    check(await flake.evaluate(el=>getComputedStyle(el).animationPlayState==='paused') &&
      await festiveLight.evaluate(el=>getComputedStyle(el).animationPlayState==='paused') &&
      await sleigh.evaluate(el=>getComputedStyle(el).animationPlayState==='paused'),
      'Christmas effects pause when a visible window loses focus');
    await page.evaluate(()=>{
      delete document.hasFocus;
      window.dispatchEvent(new Event('focus'));
    });
    check(await sleigh.evaluate(el=>getComputedStyle(el).animationPlayState==='running'),
      'Christmas effects resume when the window regains focus');
    await page.emulateMedia({reducedMotion:'reduce'});
    check(await artwork.isVisible() && await flake.isVisible() &&
      await flake.evaluate(el=>el.getAnimations().length===0 && getComputedStyle(el).transform==='none') &&
      await festiveLight.evaluate(el=>el.getAnimations().length===0) &&
      await sleigh.evaluate(el=>el.getAnimations().length===0),
      'Reduced motion preserves the visible artwork and freezes snow, lights and sleigh');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.screenshot({path:out+'/christmas-winter-welcome.png'});
    await page.setViewportSize({width:375,height:780});
    await page.getByRole('button',{name:'Ẩn không gian dự án',exact:true}).click();
    await winterWelcome.getByRole('button',{name:'SQL mới',exact:true}).click({trial:true});
    check(await village.evaluate(el=>{
      const status=el.previousElementSibling.getBoundingClientRect();
      const cursor=el.nextElementSibling.getBoundingClientRect();
      const adornment=el.getBoundingClientRect();
      return status.width>0 && cursor.width>0 && adornment.width>0 &&
        status.right<=adornment.left && adornment.right<=cursor.left;
    }),'Status bar keeps the connection and cursor text beside the village at 375 px');
    check(true,'Welcome actions remain reachable on a narrow window');
    await page.screenshot({path:out+'/christmas-winter-welcome-375.png'});
    await page.setViewportSize({width:1440,height:1000});
    await winterWelcome.getByRole('button',{name:'SQL mới',exact:true}).click();
    await page.locator('.monaco-editor').first().waitFor();
    check(await page.evaluate(()=>document.documentElement.dataset.theme==='Christmas' &&
      window.__bootThemes.every(theme=>theme==='Christmas')),'Workbench keeps the saved theme while opening');
    const settingsButton=page.getByRole('button',{name:'Cài đặt',exact:true});
    await settingsButton.click();
    await page.getByRole('checkbox',{name:'Hiệu ứng hạt',exact:true}).uncheck();
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.locator('.christmas-lights-moving,.christmas-snow-moving,.christmas-status-moving').first().waitFor({state:'detached'});
    check(await festiveLight.isVisible() && await sleigh.isVisible(),
      'The settings toggle freezes seasonal effects and leaves the artwork visible');
    await settingsButton.click();
    await page.getByRole('checkbox',{name:'Hiệu ứng hạt',exact:true}).check();
    await page.getByRole('radio',{name:'Tương phản cao',exact:true}).click();
    await page.getByLabel('Màu nhấn',{exact:true}).fill('#ad82ee');
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='High Contrast');
    check(await page.locator('.christmas-hat,.christmas-lights,.christmas-snow,.christmas-status-scene').count()===0,
      'High Contrast removes the seasonal decorations');
    await page.getByRole('button',{name:'Đổi theme',exact:true}).click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='Christmas' &&
      [...document.querySelectorAll('.monaco-editor-background')].some(el=>getComputedStyle(el).backgroundColor==='rgb(244, 251, 255)'));
    check(await page.getByLabel('Đổi theme',{exact:true}).evaluate(el=>
      getComputedStyle(el).getPropertyValue('--primary').trim()==='#ad82ee'),
      'Quick theme cycle applies Christmas to Monaco and keeps the global accent');
    await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
    const paletteDisclosure=page.locator('details:has(.button-theme-row) > summary');
    if(await paletteDisclosure.count()) await paletteDisclosure.click();
    await page.getByRole('button',{name:'Màu mặc định',exact:true}).click();
    check(await page.getByLabel('Màu nhấn',{exact:true}).inputValue()==='#075585','Christmas uses its winter blue default accent');
    const secondaryForeground=page.getByLabel('Secondary · Chữ / icon',{exact:true});
    await secondaryForeground.fill('#647581');
    check(await page.getByRole('alert').filter({hasText:'Giáng sinh · Secondary'}).isVisible(),
      'Christmas secondary customization checks contrast against the filled button background');
    await secondaryForeground.locator('..').getByRole('button',{name:'Mặc định',exact:true}).click();
    const christmasButton=page.getByLabel('Primary · Nền',{exact:true});
    await christmasButton.fill('#176695');
    const previewButton=await page.getByLabel('Xem trước màu nút').getByRole('button',{name:'Lưu',exact:true}).elementHandle();
    await page.waitForFunction(el=>getComputedStyle(el).backgroundColor==='rgb(23, 102, 149)',previewButton);
    check(true,'Christmas button palette previews custom colors');
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--button-primary-background')==='#176695' &&
      !document.documentElement.style.getPropertyValue('--primary'));
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='settings.save' &&
      call.payload.settings.theme==='Christmas' && call.payload.settings.accentColor===null &&
      call.payload.settings.buttonColors?.Christmas?.primary?.background==='#176695')),
      'Christmas theme and palette are sent to native settings after resetting the global accent');
    await page.screenshot({path:out+'/desktop-code-christmas.png'});
    await page.getByRole('button',{name:'Đổi theme',exact:true}).click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='Light' &&
      !document.documentElement.style.getPropertyValue('--button-primary-background'));
    await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
    await page.getByRole('radio',{name:'Giáng sinh',exact:true}).click();
    if (await paletteDisclosure.count()) await paletteDisclosure.click();
    check(await christmasButton.inputValue()==='#176695','Settings restores the Christmas palette when reselecting the theme');
    await page.getByRole('button',{name:'Đặt lại màu của theme',exact:true}).click();
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='Christmas' &&
      !document.documentElement.style.getPropertyValue('--button-primary-background'));
    check(true,'Christmas palette reset restores the default buttons');
    check(errors.length===0,'No uncaught browser errors');
  } else if(workspaceLayoutRegression){
    const projectPicker=page.getByRole('dialog',{name:'Dự án của bạn'});
    await projectPicker.getByRole('button',{name:'Đóng',exact:true}).click();
    const maintenance=page.getByRole('button',{name:'Thao tác dự án',exact:true});
    check(await maintenance.isDisabled(),'Maintenance is disabled without a project');
    await page.locator('.context-project').click();
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await projectPicker.waitFor({state:'detached'});
    await page.setViewportSize({width:375,height:800});
    const search=page.getByRole('button',{name:'Tìm file, lệnh và công cụ',exact:true});
    const folderPicker=page.locator('.contextbar').getByRole('button',{name:'Mở thư mục',exact:true});
    const projectName=page.getByRole('button',{name:'Dự án thử UI',exact:true});
    const fits=locator=>locator.evaluate(node=>{
      const bounds=node.getBoundingClientRect();
      return bounds.width>0 && bounds.left>=0 && bounds.right<=innerWidth;
    });
    check(await search.count()===1 && await fits(search) && await fits(folderPicker) && await fits(projectName),
      'Single command search, project name and folder picker fit at 375px');
    const commandInput=page.getByRole('textbox',{name:'Tìm lệnh hoặc file'});
    await search.click();
    await commandInput.waitFor();
    await page.keyboard.press('Escape');
    await commandInput.waitFor({state:'detached'});
    await page.keyboard.press('Control+Shift+p');
    await commandInput.waitFor();
    await page.keyboard.press('Escape');
    await commandInput.waitFor({state:'detached'});
    check(true,'Command search opens by click and its keyboard shortcut');
    const workspacePath=page.locator('.workspace-path-action');
    const longPath=await workspacePath.textContent();
    check(await workspacePath.evaluate(node=>node.clientWidth>0 && node.scrollWidth>node.clientWidth),
      'Long workspace path is truncated in the available space');
    await workspacePath.click();
    await page.waitForFunction(path=>window.__nativeCalls.some(call=>call.method==='workspace.reveal'&&call.payload.path===path),longPath);
    await page.getByRole('button',{name:'Sao chép đường dẫn thư mục',exact:true}).press('Enter');
    await page.waitForFunction(path=>window.__nativeCalls.some(call=>call.method==='clipboard.write'&&call.payload.text===path),longPath);
    await folderPicker.click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='workspace.folder'));
    check(true,'Narrow workspace can reveal or copy the full path and open the folder picker');
    await maintenance.press('Enter');
    await page.keyboard.press('Tab');
    const refresh=page.getByRole('button',{name:'Làm mới web.config',exact:true});
    const clear=page.getByRole('button',{name:'Xóa Structure/App',exact:true});
    check(await refresh.evaluate(node=>node===document.activeElement),'Maintenance buttons are reachable by keyboard');
    await page.keyboard.press('Escape');
    await refresh.waitFor({state:'detached'});
    check(await maintenance.evaluate(node=>node===document.activeElement),'Escape closes maintenance and restores focus');
    await maintenance.press('Space');
    await clear.focus();
    await page.keyboard.press('Tab');
    await clear.waitFor({state:'detached'});
    await maintenance.click();
    await page.locator('.topbar').click({position:{x:2,y:2}});
    await clear.waitFor({state:'detached'});
    check(true,'Maintenance closes when focus leaves or the user clicks outside');
    await page.evaluate(()=>{window.__holdProjectRefresh=true;});
    await maintenance.click();
    await refresh.click();
    await page.waitForFunction(()=>window.__releaseProjectRefresh);
    check(await maintenance.isDisabled(),'Maintenance is disabled during a request');
    await page.evaluate(()=>window.__releaseProjectRefresh());
    await page.getByText('Đã lưu lại web.config',{exact:true}).waitFor();
    await maintenance.click();
    await clear.click();
    const confirmation=page.getByRole('dialog',{name:'Xóa file trong Structure/App'});
    await confirmation.getByText(/Xóa 2 file/).waitFor();
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='project.structure.clear')),
      'Cleanup previews the target before deletion');
    await confirmation.getByRole('button',{name:'Hủy',exact:true}).click();
    await maintenance.click();
    await clear.click();
    await confirmation.getByRole('button',{name:'Xóa file',exact:true}).click();
    await page.getByText('Đã xóa 2 file trong Structure/App',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
    const settingsDialog=page.locator('dialog[open]');
    const disclosure=settingsDialog.getByText('Màu nút tùy chỉnh',{exact:true});
    const primaryBackground=settingsDialog.getByLabel('Primary · Nền',{exact:true});
    const primaryForeground=settingsDialog.getByLabel('Primary · Chữ / icon',{exact:true});
    check(!await primaryBackground.isVisible() &&
      await settingsDialog.getByRole('radio',{name:'Sáng',exact:true}).isVisible() &&
      await settingsDialog.getByLabel('Màu nhấn',{exact:true}).isVisible() &&
      await settingsDialog.getByRole('checkbox',{name:'Hiệu ứng hạt'}).isVisible(),
    'Only the custom button palette starts collapsed');
    await disclosure.click();
    await primaryBackground.fill('#123456');
    await primaryForeground.fill('#123456');
    await disclosure.click();
    const warning=settingsDialog.getByRole('alert').filter({hasText:'Cần tăng độ tương phản'});
    check(await warning.isVisible()&&!await primaryForeground.isVisible(),
      'Contrast warning remains visible with the custom palette collapsed');
    check(await settingsDialog.getByRole('button',{name:'Lưu thay đổi',exact:true}).isDisabled(),
      'Saving still validates button color contrast');
    check(errors.length===0,'Workspace layout reported no browser errors');
  } else if(process.argv.includes('--sql-definition-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Decrypt SQL',exact:true}).click();
    const panel=page.getByRole('tabpanel',{name:'Decrypt SQL',exact:true});
    const targetPicker=panel.getByRole('button',{name:'Chọn database'});
    await targetPicker.waitFor();
    check(await targetPicker.isVisible() && await targetPicker.isDisabled(), 'Database picker stays visible before login');
    await panel.getByLabel('Instance Name').fill('Fixture');
    await panel.getByLabel('Username').fill('fixture_user');
    await panel.getByLabel('Password').fill('fixture_password');
    await panel.getByRole('button',{name:'Kết nối',exact:true}).click();
    await panel.getByRole('button',{name:'Chọn database',exact:true}).click();
    await panel.getByRole('option',{name:'Fixture_Local',exact:true}).click();
    await panel.getByRole('textbox',{name:'Đối tượng SQL'}).fill('dbo.usp_DonHang, dbo.vw_TonKho, dbo.usp_An, dbo.usp_Thieu');
    await page.evaluate(()=>{window.__holdDefinitionLookup=true;});
    await panel.getByRole('button',{name:'Tra cứu',exact:true}).click();
    const stop=panel.getByRole('button',{name:'Dừng tra cứu',exact:true});
    check(await stop.locator('svg').isVisible() && await stop.textContent()==='', 'Lookup turns into an icon-only stop button');
    await stop.click();
    await page.waitForFunction(()=>{
      const lookup=window.__nativeCalls.findLast(call=>call.method==='schema.definitions');
      return window.__nativeCalls.some(call=>call.method==='operation.cancel'&&call.payload.requestId===lookup?.requestId);
    });
    await page.evaluate(()=>{window.__holdDefinitionLookup=false;window.__cancelDefinitionLookup();});
    await panel.getByRole('button',{name:'Tra cứu',exact:true}).click();
    await panel.getByText('4 đối tượng',{exact:true}).waitFor();
    await panel.locator('.definition-editor .monaco-editor').waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='schema.definitions'&&
      call.payload.targetId==='local-fixture')), 'Definition lookup uses the selected direct database');
    check(await panel.getByText('Cần quyền xem',{exact:true}).count()===1 &&
      await panel.getByText('Không tìm thấy',{exact:true}).count()===1,
      'Unavailable definitions and missing objects stay separate');
    await panel.getByRole('button',{name:'Sao chép',exact:true}).click();
    await panel.getByText('Đã sao chép SQL.',{exact:true}).waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='clipboard.write' &&
      call.payload.text==='CREATE PROCEDURE dbo.usp_DonHang AS SELECT 42;')), 'Copy returns the original definition text');
    await panel.getByRole('button',{name:/dbo\.vw_TonKho.*Đã mã hóa/}).click();
    check(await panel.locator('.definition-editor').count()===0, 'Encrypted result has no database definition');
    await panel.getByRole('button',{name:'Mở tệp .sql gốc'}).click();
    await panel.getByText('Nguồn · vw_TonKho.sql',{exact:true}).waitFor();
    await panel.getByRole('button',{name:'Mở trong tab SQL',exact:true}).click();
    await page.getByRole('tab',{name:'vw_TonKho.sql',exact:true}).waitFor();
    check(await page.getByRole('button',{name:'Database của tab',exact:true}).textContent().then(value=>value.includes('Fixture_Local')),
      'An opened source preview creates a SQL tab scoped to the lookup connection');
    await page.getByRole('tab',{name:'Decrypt SQL',exact:true}).click();
    await targetPicker.click();
    await page.getByRole('option',{name:/Fixture_Other/}).click();
    await panel.getByText('4 đối tượng',{exact:true}).waitFor({state:'detached'});
    check(await panel.getByText('4 đối tượng',{exact:true}).count()===0, 'Changing connection clears the previous database results');
    await panel.getByRole('button',{name:'Tra cứu',exact:true}).click();
    await panel.getByText('4 đối tượng',{exact:true}).waitFor();
    await page.setViewportSize({width:900,height:650});
    await page.screenshot({path:out+'/sql-definition-narrow.png'});
    check(await panel.evaluate(element=>element.scrollWidth<=element.clientWidth), 'Definition tool fits a narrow workspace');
    await page.setViewportSize({width:1440,height:900});
    await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
    await page.getByRole('radio',{name:'Tối',exact:true}).click();
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await panel.locator('.definition-editor .monaco-editor.vs-dark').waitFor();
    await page.screenshot({path:out+'/sql-definition-dark.png',animations:'disabled'});
    await page.getByRole('button',{name:'Đóng Decrypt SQL'}).click();
    await page.getByRole('button',{name:'Decrypt SQL',exact:true}).click();
    check(await panel.getByLabel('Instance Name').inputValue()==='Fixture' &&
      await panel.getByLabel('Username').inputValue()==='fixture_user' &&
      await panel.getByLabel('Đối tượng SQL').inputValue().then(value=>value.includes('dbo.usp_DonHang')) &&
      await panel.getByLabel('Password').inputValue()==='',
      'Reopening Decrypt SQL restores the last inputs and leaves the password empty');
    await panel.getByLabel('Password').fill('fixture_password');
    await panel.getByRole('button',{name:'Kết nối',exact:true}).click();
    await panel.getByRole('button',{name:'Chọn database',exact:true}).getByText('Fixture_Other',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Đóng Decrypt SQL'}).click();
    check(errors.length===0, 'Closing the definition tool leaves no browser errors');
  } else if(process.argv.includes('--compare-regression')){
    await page.getByRole('dialog',{name:'Dự án của bạn'}).getByRole('button',{name:'Đóng',exact:true}).click();
    await page.getByRole('button',{name:'Mở file',exact:true}).first().click();
    const file=page.getByRole('tab',{name:'fixture.xml',exact:true});
    await file.waitFor();
    await page.keyboard.press('Control+Shift+p');
    await page.getByRole('textbox',{name:'Tìm lệnh hoặc file'}).fill('So sánh văn bản / thư mục');
    await page.getByRole('dialog').getByRole('button',{name:'So sánh văn bản / thư mục',exact:true}).click();
    const panel=page.getByRole('tabpanel',{name:'So sánh',exact:true});
    const compareTab=page.getByRole('tab',{name:'So sánh',exact:true});
    const editors=panel.locator('.compare-editors');
    const left=editors.getByRole('textbox',{name:/Bên trái · Nội dung/});
    const right=editors.getByRole('textbox',{name:/Bên phải · Nội dung/});
    const result=panel.getByRole('status');
    const edit=panel.getByRole('button',{name:'Sửa nội dung',exact:true});
    const compare=panel.getByRole('button',{name:'So sánh',exact:true});
    async function typeText(editor,text){
      await editor.focus();
      await page.keyboard.press('Control+a');
      if(text) await page.keyboard.insertText(text);
      else await page.keyboard.press('Backspace');
    }
    await editors.getByText('<root>Tiếng Việt</root>',{exact:true}).waitFor();
    const leftText='start\nold\nkeep1\nremove\nkeep2\nend';
    await typeText(left,leftText);
    await typeText(right,'start\nnew\nkeep1\nkeep2\ninsert\nend');
    const inputBounds=await editors.boundingBox();
    await page.keyboard.press('Control+e');
    await result.getByText('3 dòng khác biệt',{exact:true}).waitFor();
    check(await result.getByText('~ 1 sửa',{exact:true}).isVisible() &&
      await result.getByText('+ 1 thêm',{exact:true}).isVisible() &&
      await result.getByText('− 1 xóa',{exact:true}).isVisible(),
      'Counts one changed, inserted and deleted line separately');
    const diffBounds=await editors.boundingBox();
    check(await editors.locator('.monaco-diff-editor').count()===1 && !(await left.count()) &&
      Math.abs(inputBounds.y-diffBounds.y)<1 && Math.abs(inputBounds.height-diffBounds.height)<1 &&
      !(await page.locator('dialog[open]').count()),
      'The side-by-side diff replaces the input in the same workspace region');
    await panel.getByRole('button',{name:'Khác biệt tiếp theo'}).click();
    await page.screenshot({path:out+'/compare-diff.png'});
    await page.setViewportSize({width:900,height:650});
    check(await editors.locator('.original-in-monaco-diff-editor, .modified-in-monaco-diff-editor').count()===2 &&
      await panel.evaluate(element=>element.scrollWidth<=element.clientWidth),
      'Both diff panes fit in a narrow desktop window');
    await page.setViewportSize({width:1440,height:1000});
    await file.click();
    check(!(await panel.isVisible()),'Document remains accessible while Compare is open');
    await compareTab.click();
    await result.getByText('3 dòng khác biệt',{exact:true}).waitFor();
    await edit.click();
    await editors.getByText('old',{exact:true}).waitFor();
    await typeText(right,leftText);
    await compare.click();
    await result.getByText('0 dòng khác biệt · Hai nội dung giống nhau',{exact:true}).waitFor();
    await edit.click();
    await panel.getByRole('button',{name:'Chọn tệp bên phải'}).click();
    await page.waitForFunction(()=>document.querySelector('#compare-path-right')?.value.endsWith('fixture.xml'));
    const otherPath=panel.getByRole('textbox',{name:'Đường dẫn tệp bên trái'});
    await otherPath.fill('C:\\Fixture\\other.xml');
    await compare.click();
    await result.getByText('0 dòng khác biệt · Hai nội dung giống nhau',{exact:true}).waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='document.open' &&
      call.payload.path==='C:\\Fixture\\other.xml')) &&
      await page.getByRole('tab',{name:'other.xml',exact:true}).count()===0,
      'Loads both picker and manually entered files without opening document tabs');
    await panel.getByRole('button',{name:'Thư mục',exact:true}).click();
    await panel.getByRole('button',{name:'Chọn thư mục bên trái'}).click();
    await panel.getByRole('button',{name:'Chọn thư mục bên phải'}).click();
    await compare.click();
    await panel.getByText('sample.sql',{exact:true}).waitFor();
    await panel.getByRole('button',{name:'Văn bản',exact:true}).click();
    await result.getByText('0 dòng khác biệt · Hai nội dung giống nhau',{exact:true}).waitFor();
    await edit.click();
    await typeText(left,'');
    await typeText(right,'insert one\ninsert two');
    await compare.click();
    await result.getByText('+ 2 thêm',{exact:true}).waitFor();
    await edit.click();
    await typeText(left,'remove one\nremove two');
    await typeText(right,'');
    await compare.click();
    await result.getByText('− 2 xóa',{exact:true}).waitFor();
    check(true,'An empty input contributes zero lines to addition and deletion counts');
    await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
    await page.getByRole('radio',{name:'Tối',exact:true}).click();
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.waitForFunction(()=>document.documentElement.dataset.theme==='Dark');
    await editors.locator('.monaco-editor.vs-dark').first().waitFor();
    await page.screenshot({path:out+'/compare-diff-dark.png'});
    await page.getByRole('button',{name:'Đóng So sánh',exact:true}).click();
    await file.waitFor();
    check(await compareTab.count()===0 && await file.getAttribute('aria-selected')==='true' && errors.length===0,
      'Closing Compare returns to the document without browser errors');
  } else if(process.argv.includes('--editor-goto-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Mở file',exact:true}).first().click();
    await page.getByRole('tab',{name:'fixture.xml',exact:true}).waitFor();
    const info=page.getByRole('button',{name:'Thông tin source',exact:true});
    await info.click();
    await page.getByRole('region',{name:'Thông tin source'}).getByText('fixture_table',{exact:true}).waitFor();
    await info.click();
    await page.getByRole('region',{name:'Thông tin source'}).waitFor({state:'detached'});
    check(true,'The same information icon opens and closes source info');
    const editor=page.locator('.editor-group.focused .monaco-editor').first();
    await editor.click({position:{x:110,y:24}});
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('<!DOCTYPE dir [<!ENTITY demo SYSTEM "fixture.ent">]>\n<dir>\n<toolbar>\n<button id="New"/>\n</toolbar>\n<fields>\n<field name="code"/>\n</fields>\n<queries><query id="Load"/></queries>\n</dir>');
    await page.keyboard.press('Control+g');
    const goto=page.getByRole('dialog',{name:'Go to'});
    const tags=goto.getByRole('listbox',{name:'Tag',exact:true});
    const details=goto.getByRole('listbox',{name:'Detail',exact:true});
    check(await tags.getByRole('option',{selected:true}).textContent()==='fields','GoTo prioritizes fields ahead of toolbar');
    await tags.press('t');
    await tags.press('ArrowRight');
    await details.press('ArrowDown');
    check(await details.getByRole('option',{selected:true}).textContent()==='End','GoTo selects a detail with the keyboard');
    await details.press('Enter');
    await goto.waitFor({state:'detached'});
    await page.waitForFunction(()=>!!document.querySelector('.monaco-editor .selected-text'));
    await page.keyboard.press('Control+g');
    check(await details.getByRole('option',{selected:true}).textContent()==='End','GoTo restores the last successful selection');
    await tags.press('e');
    await details.getByRole('option',{name:'demo',exact:true}).waitFor();
    await tags.press('q');
    await details.getByRole('option',{name:'Load',exact:true}).waitFor();
    await page.keyboard.press('Escape');
    await goto.waitFor({state:'detached'});
    check(true,'GoTo exposes entity declarations and Escape closes the dialog');
  } else if(process.argv.includes('--editor-scroll-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'SQL mới',exact:true}).click();
    const editor=page.locator('.monaco-editor:visible');
    await editor.click({position:{x:160,y:35}});
    await page.keyboard.insertText('SELECT 1;\n'.repeat(200));
    const wheelDistance=async pane=>{
      await pane.click({position:{x:160,y:35}});
      const thumb=await pane.locator('.scrollbar.vertical .slider').first().elementHandle();
      await page.keyboard.press('Control+Home');
      await page.waitForFunction(element=>parseFloat(element.style.top)===0,thumb);
      await page.mouse.wheel(0,120);
      await page.waitForFunction(element=>parseFloat(element.style.top)>0,thumb);
      await page.waitForTimeout(250); // Monaco smooth scrolling interpolates the slider position.
      return thumb.evaluate(element=>parseFloat(element.style.top));
    };
    const baseline=await wheelDistance(editor);
    const openSettings=async()=>{
      await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
      await page.getByRole('button',{name:'Trình soạn thảo',exact:true}).click();
    };
    const speed=page.getByRole('button',{name:'Tốc độ cuộn chuột',exact:true});
    const chooseSpeed=async label=>{
      await speed.click();
      await page.getByRole('option',{name:label,exact:true}).click();
    };
    await openSettings();
    check((await speed.textContent()).includes('1× (Mặc định)'), 'Legacy settings show the original 1× wheel speed');
    await chooseSpeed('0,5×');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog',{name:'Bỏ thay đổi cài đặt?',exact:true}).getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    check(Math.abs(await wheelDistance(editor)-baseline)<=1, 'Closing settings without saving keeps the current wheel distance');
    const splitToggle=page.getByRole('button',{name:'Chia editor',exact:true});
    await splitToggle.click();
    const [left,right]=[editor.nth(0),editor.nth(1)];
    const splitBaseline=await wheelDistance(right);
    await openSettings();
    await chooseSpeed('3×');
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    check(await wheelDistance(left)>baseline*2 && await wheelDistance(right)>splitBaseline*2,
      'Saved wheel speed changes the scroll distance in both open editor panes');
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='settings.save'&&
      call.payload.settings.editorMouseWheelScrollSensitivity===3)), 'Wheel sensitivity is sent to the native settings store');
    const editorFontSize=await right.locator('.view-lines').evaluate(lines=>parseFloat(getComputedStyle(lines).fontSize));
    await page.keyboard.down('Control');
    await page.mouse.wheel(0,-120);
    await page.keyboard.up('Control');
    await page.waitForFunction(size=>parseFloat(getComputedStyle(document.querySelector('.monaco-editor .view-lines')).fontSize)>size,editorFontSize);
    check(true, 'Ctrl+wheel still zooms the editor with a custom scroll speed');
    await splitToggle.click();
    await openSettings();
    check((await speed.textContent()).includes('3×'), 'Reopening settings shows the saved wheel speed');
    await speed.scrollIntoViewIfNeeded();
    await page.screenshot({path:out+'/editor-wheel-settings.png',animations:'disabled'});
    await page.setViewportSize({width:375,height:700});
    await speed.scrollIntoViewIfNeeded();
    check(await speed.evaluate(element=>element.getBoundingClientRect().right<=innerWidth),
      'Wheel speed control fits at 375 px');
    await page.screenshot({path:out+'/editor-wheel-settings-375.png',animations:'disabled'});
  } else if(process.argv.includes('--advance-note-regression')){
  await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
  await page.locator('dialog').waitFor({state:'detached'});
  await page.getByRole('button',{name:'Tìm file, lệnh và công cụ',exact:true}).click();
  await page.getByRole('textbox',{name:'Tìm lệnh hoặc file'}).fill('Generate Update');
  await page.getByRole('dialog').getByRole('button',{name:/^Generate Update/}).click();
  const panel=page.getByRole('tabpanel',{name:'Generate Update'});
  await panel.getByRole('button',{name:'Thêm',exact:true}).click();
  const filePath=panel.getByRole('textbox',{name:'File Path',exact:true});
  const firstPath='C:\\Fixture\\fixture.xml',secondPath='C:\\Fixture\\long.sql';
  await filePath.fill(firstPath);
  await filePath.press('End');
  await filePath.press('Enter');
  check(await filePath.inputValue()===firstPath+'\n','Generate Update preserves a trailing newline while typing');
  await page.keyboard.insertText(secondPath);
  check(await filePath.inputValue()===firstPath+'\n'+secondPath,'Generate Update accepts the next source path on its own line');
  await panel.getByRole('button',{name:'Sửa tiêu đề',exact:true}).click();
  const title=panel.getByRole('textbox',{name:'Tiêu đề yêu cầu',exact:true});
  await title.fill('Fixture blur');
  await title.press('Tab');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='advanceNote.save'&&
    call.payload.items[0].title==='Fixture blur'&&call.payload.items[0].sourceFiles.length===2));
  check(true,'Blurring the Generate Update title saves the full request');
  await panel.getByRole('button',{name:'Sửa tiêu đề',exact:true}).click();
  await title.fill('Fixture Ctrl+S');
  await title.press('Control+s');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='advanceNote.save'&&
    call.payload.items[0].title==='Fixture Ctrl+S'));
  check(true,'Ctrl+S saves Generate Update while its title has focus');
  await title.fill('Fixture generated');
  await panel.getByRole('button',{name:'Generate Update',exact:true}).click();
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='advanceNote.generateUpdate'&&
    call.payload.item.title==='Fixture generated'&&call.payload.item.sourceFiles.length===2));
  const output=panel.getByRole('textbox',{name:'Đường dẫn gói update',exact:true});
  await output.waitFor();
  check((await output.inputValue()).endsWith('TEST-PC-Update-Fixture'),'Generating while editing uses the saved title and shows the package path');
  await panel.getByRole('button',{name:'Mở thư mục',exact:true}).click();
  const outputPath=await output.inputValue();
  await page.waitForFunction(path=>window.__nativeCalls.some(call=>call.method==='workspace.reveal'&&call.payload.path===path),outputPath);
  await panel.getByRole('button',{name:'Xóa',exact:true}).click();
  await page.getByRole('dialog',{name:'Xóa yêu cầu?',exact:true}).getByRole('button',{name:'Hủy',exact:true}).click();
  check(await panel.getByRole('heading',{name:'Fixture generated',exact:true}).isVisible(),'Canceling the themed delete confirmation preserves the request');
  const positions=await panel.locator('.advance-note').evaluate(element=>
    [...element.children].filter(child=>child.matches('.advance-note-list, .advance-note-detail, .advance-note-source')).map(child=>child.getBoundingClientRect().left));
  check(positions.length===3&&positions[0]<positions[1]&&positions[1]<positions[2],'Source ERP occupies the rightmost column');
  await page.screenshot({path:out+'/generate-update-layout.png',animations:'disabled'});
  await page.getByRole('button',{name:'Đóng thông báo',exact:true}).click();
  await page.getByRole('button',{name:'Ẩn không gian dự án',exact:true}).click();
  await page.setViewportSize({width:375,height:700});
  check(await panel.locator('.advance-note').evaluate(element=>element.scrollWidth<=element.clientWidth+1),
    'Generate Update fits inside the workspace at 375 px');
  check(await panel.locator('.advance-note-detail').evaluate(element=>
    element.querySelector('.advance-note-actions').getBoundingClientRect().bottom<=
      element.querySelector('.advance-note-output').getBoundingClientRect().top),
    'Generate Update actions stay above the output path at 375 px');
  await page.screenshot({path:out+'/generate-update-layout-375.png',animations:'disabled'});
  } else if(process.argv.includes('--erp-menu-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    const row=page.getByRole('button',{name:'Nhân viên',exact:true});
    await row.focus();await row.press('F3');
    const editor=page.locator('#menu-editor-panel');
    await editor.getByLabel('Main').fill('fixture.aspx');
    await editor.getByRole('button',{name:'Tải lại',exact:true}).click();
    const confirm=page.getByRole('dialog',{name:'Bỏ thay đổi menu?'});
    await confirm.getByRole('button',{name:'Hủy',exact:true}).click();
    check(await editor.getByLabel('Main').inputValue()==='fixture.aspx','Cancel keeps the unsaved ERP menu edit');
    await editor.getByRole('button',{name:'Tải lại',exact:true}).click();
    await page.screenshot({path:out+'/erp-menu-confirm.png',animations:'disabled'});
    await confirm.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
    await waitForInputValue(editor.getByLabel('Main'),'nhanvien.aspx');
    check(true,'Confirm reload discards the ERP menu edit');
    await editor.getByRole('button',{name:'Thêm mới',exact:true}).click();
    await editor.getByLabel(/^Tên tiếng Việt/).fill('Menu fixture');
    await editor.getByRole('button',{name:'Lưu',exact:true}).click();
    const notice=page.locator('.table-notice');
    await notice.getByText('Đã lưu menu.',{exact:true}).waitFor({timeout:5000});
    await notice.getByRole('button',{name:'Đóng thông báo'}).click();
    await notice.waitFor({state:'hidden'});
    check(await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='project.menu.save'&&
      c.payload.mode==='new'&&c.payload.values.menu_id==='AA.00.01')),
      'Save sends the new command ID and shows a dismissible custom notice');
    await editor.getByLabel('Main').fill('fixture.aspx');
    await editor.getByRole('button',{name:'Đóng',exact:true}).click();
    await confirm.getByRole('button',{name:'Bỏ thay đổi',exact:true}).click();
    await editor.waitFor({state:'detached'});
    check(true,'Close uses the same ERP menu confirmation');
  } else if(process.argv.includes('--ghost-text-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Mở file',exact:true}).first().click();
    const xmlTab=page.getByRole('tab',{name:'fixture.xml',exact:true});
    await xmlTab.waitFor();
    const editor=page.locator('.editor-group.focused .monaco-editor').first();
    const ghost=editor.locator('.ghost-text-decoration');
    const view=editor.locator('.view-lines');
    await editor.click({position:{x:110,y:24}});
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('<field name="{{demo}}" type=""/>');
    for(let index=0;index<3;index++)await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('Dec');
    await ghost.filter({hasText:'imal'}).first().waitFor({timeout:5000});
    await editor.screenshot({path:out+'/xml-ghost-text.png',animations:'disabled'});
    await page.keyboard.press('Escape');
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).includes('type="Dec"'),'Escape dismisses XML ghost text without editing the model');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('c');
    await ghost.first().waitFor();
    await page.keyboard.press('Tab');
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).includes('type="Decimal"'),'Tab accepts XML ghost text before navigating template tokens');
    await page.keyboard.press('Tab');
    await editor.locator('.selected-text').first().waitFor();
    check(true,'Tab still navigates to a template token after ghost text closes');

    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('<field name="{{demo}}" type=""/>');
    for(let index=0;index<3;index++)await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('Dec');
    await ghost.filter({hasText:'imal'}).first().waitFor();
    await page.keyboard.press('Control+Space');
    await editor.locator('.suggest-widget .monaco-list-row.focused').filter({hasText:'Decimal'}).first().waitFor();
    await page.keyboard.press('Tab');
    await editor.locator('.suggest-widget .monaco-list-row').filter({hasText:'Decimal'}).first().waitFor({state:'detached'});
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).includes('type="Decimal"'),'Ctrl+Space opens the popup over ghost text and Tab accepts its selection');

    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('<query>SELECT @@u</query>');
    await page.keyboard.press('Control+Home');
    for(let index=0;index<'<query>SELECT @@u'.length;index++)await page.keyboard.press('ArrowRight');
    await page.keyboard.type('s');
    await ghost.filter({hasText:'erID'}).first().waitFor({timeout:5000}).catch(async error=>{
      throw Error(`Embedded SQL ghost text missing: ${await view.textContent()}`,{cause:error});
    });
    await page.keyboard.press('Tab');
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).replace(/\u00a0/g,' ').includes('SELECT @@userID</query>'),'Embedded SQL accepts a FAST session-variable ghost suggestion');

    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('<query>s</query>');
    await page.keyboard.press('Control+Home');
    for(let index=0;index<'<query>s'.length;index++)await page.keyboard.press('ArrowRight');
    await page.keyboard.type('e');
    await ghost.filter({hasText:'lect'}).first().waitFor();
    await page.keyboard.press('Tab');
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).includes('<query>select</query>'),'Embedded SQL accepts a keyword in the typed case');

    await page.keyboard.press('Control+a');
    await page.keyboard.type('<');
    await page.keyboard.type('fi');
    await page.keyboard.type('e');
    await ghost.filter({hasText:'ld'}).first().waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='xml.complete' &&
      call.payload.inline && call.payload.text==='<fie>' && call.payload.offset===4)),
      'XML inline completion sees the automatically paired > after the caret');
    await page.keyboard.press('Tab');
    await ghost.waitFor({state:'detached'});
    await page.waitForFunction(()=>document.querySelector('.editor-group.focused .view-lines')?.textContent.includes('<field>'));
    const completedTag=await view.textContent();
    check(!completedTag.includes('<field>>'),
      'XML ghost text completes the tag name before the existing >');

    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('<lo');
    await page.keyboard.type('o');
    await editor.locator('.suggest-widget .monaco-list-row').filter({hasText:'<lookup'}).first().waitFor();
    check(await ghost.count()===0,'An XML snippet alias keeps its popup expansion instead of inserting an invalid literal tag');
    await page.keyboard.press('Escape');
    await page.getByRole('button',{name:'File mới',exact:true}).click();
    await editor.click({position:{x:110,y:24}});
    await page.keyboard.type('se');
    await ghost.filter({hasText:'lect'}).first().waitFor();
    check(await ghost.first().evaluate(element=>{
      const style=getComputedStyle(element),prefix=element.previousElementSibling;
      return style.fontStyle==='normal'&&prefix&&style.fontWeight===getComputedStyle(prefix).fontWeight;
    }),'Ghost text matches the weight and upright style of the typed SQL prefix');
    await editor.screenshot({path:out+'/sql-ghost-text.png',animations:'disabled'});
    await page.keyboard.press('Tab');
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).includes('select'),'SQL ghost text completes a lowercase keyword consistently');
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='sql.complete'&&call.payload.beforeCaret==='se'&&call.payload.inline&&!call.payload.targetId)),
      'Automatic SQL ghost text uses the dedicated local completion path without a database target');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('SE');
    await ghost.filter({hasText:'LECT'}).first().waitFor();
    await page.keyboard.press('Alt+]');
    await ghost.filter({hasText:/^T$/}).first().waitFor();
    await page.keyboard.press('Alt+[');
    await ghost.filter({hasText:'LECT'}).first().waitFor();
    await page.keyboard.press('Tab');
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).includes('SELECT'),'SQL cycles matching keywords and accepts an uppercase keyword consistently');
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('se');
    await page.keyboard.type('l');
    await ghost.filter({hasText:'ect'}).first().waitFor();
    await page.keyboard.press('Home');
    await ghost.waitFor({state:'detached'});
    check((await view.textContent()).includes('sel'),'Moving the caret dismisses visible SQL ghost text');
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('seNOT');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('l');
    await page.waitForFunction(()=>document.querySelector('.editor-group.focused .view-lines')?.textContent.includes('selNOT'));
    check(await ghost.count()===0,
      'Typing within an existing SQL identifier leaves the suffix untouched by ghost completion');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('se');
    await page.keyboard.type('l');
    await ghost.filter({hasText:'ect'}).first().waitFor();
    await xmlTab.click();
    await page.waitForFunction(()=>document.querySelector('.editor-group.focused .view-lines')?.textContent.includes('<loo'));
    await ghost.waitFor({state:'detached'});
    check(true,'Changing tabs dismisses SQL ghost text and restores the XML model');
    if(errors.length)console.log(JSON.stringify(errors,null,2));
    check(errors.length===0,'No uncaught browser errors');
    writeFileSync(out+'/ghost-text-report.json',JSON.stringify({passed:true,checks,transport:'browser fixture',errors},null,2));
  } else if(process.argv.includes('--xml-intellisense-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Mở file',exact:true}).first().click();
    const tab=page.getByRole('tab',{name:'fixture.xml',exact:true});
    await tab.waitFor();
    const editor=page.locator('.editor-group.focused .monaco-editor').first();
    async function complete(fragment, label, expected, accept='Enter'){
      await page.keyboard.press('Escape');
      await editor.click({position:{x:110,y:24}});
      await page.keyboard.press('Control+a');
      const [before,after='']=fragment.split('|');
      await page.keyboard.insertText(before+after);
      for(let index=0;index<after.length;index++)await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('Control+Space');
      const item=editor.locator('.suggest-widget .monaco-list-row').filter({hasText:label}).first();
      await item.waitFor();
      await page.keyboard.press(accept);
      await page.waitForFunction(value=>document.querySelector('.editor-group.focused .view-lines')?.textContent.replace(/\u00a0/g,' ').includes(value),expected,{timeout:5000})
        .catch(async error=>{throw Error(`Expected ${expected} after ${label}; got ${await editor.locator('.view-lines').textContent()}`,{cause:error});});
    }
    await complete('<loo|kux','<lookup','<lookup field="ma_demo"/>');
    check(!(await editor.locator('.view-lines').textContent()).includes('kux'),
      'XML IntelliSense replaces the whole tag prefix and keeps snippet placeholders editable');
    await page.keyboard.insertText('ma_changed');
    await page.waitForFunction(()=>document.querySelector('.editor-group.focused .view-lines')?.textContent.includes('field="ma_changed"'));
    check(true,'XML snippet selects its first placeholder');
    await complete('<field type="Dec|imxl"/>','Decimal','<field type="Decimal"/>','Tab');
    check(true,'Tab accepts XML attribute value and preserves the surrounding quotes');
    await complete('<script>f.getI|temOld</script>','getItem',"f.getItem('ma_demo')");
    check(true,'Embedded JavaScript uses the incoming completion range and snippet expansion');
    await complete('<query>SELECT @@us|erOld</query>','@@userID','SELECT @@userID</query>');
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='xml.complete'&&
      call.payload.text.includes('SELECT @@userOld')&&call.payload.targetId==='project-app'&&
      call.payload.path==='C:\\Fixture\\fixture.xml')),
      'Embedded SQL replaces a FAST session variable and sends the active document and SQL target');
    await complete('<css>.field { backg|round-old: red; }</css>','background-color','background-color: red');
    check(true,'Embedded CSS completion replaces the existing property token');
    await editor.click({position:{x:110,y:24}});
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('<field type=""/>');
    for(let index=0;index<3;index++)await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('Dec');
    await editor.locator('.ghost-text-decoration').filter({hasText:'imal'}).or(
      editor.locator('.suggest-widget .monaco-list-row').filter({hasText:'Decimal'})).first().waitFor();
    check(true,'Typing inside an XML attribute triggers a completion without Ctrl+Space');
    await editor.screenshot({path:out+'/xml-intellisense.png',animations:'disabled'});
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--request-tracking-regression')){
    await testRequestTracking();
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--catalog-source-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.getByRole('button',{name:'Nhân viên',exact:true}).click({button:'right'});
    await page.getByRole('button',{name:'Dùng làm mẫu tạo danh mục'}).click();
    const catalog=page.getByRole('dialog',{name:'Tạo danh mục',exact:true});
    await catalog.getByRole('button',{name:'Đọc mẫu'}).click();
    check(await catalog.getByLabel('Mẫu ERP').inputValue()==='nhanvien.aspx','Menu seeds the ERP template in Create catalog');
    await catalog.getByLabel('Controller mới').fill('CatalogDemo');
    await catalog.getByLabel('DanhMuc',{exact:true}).fill('DanhMucDemo');
    await catalog.getByRole('button',{name:'Xem trước'}).click();
    await catalog.locator('pre').getByText("<grid table='DanhMucDemo' />").waitFor();
    await catalog.screenshot({path:out+'/catalog-source.png'});
    await catalog.getByRole('button',{name:'Xuất source'}).click();
    await page.locator('.table-notice').getByText('Đã xuất 1 file',{exact:false}).waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='catalogSource.export'&&
      call.payload.fingerprint==='catalog-fixture'&&call.payload.tables.DanhMuc==='DanhMucDemo')),
      'Create catalog exports the reviewed configuration');
    await catalog.getByRole('button',{name:'Tạo từ mô tả'}).click();
    await catalog.getByLabel('Mô tả danh mục').fill(`Danh mục điểm đánh giá theo hệ số
Hiệu lực từ kỳ/năm: kiểu số, khoá chính
Mã điểm: kiểu chuỗi, khoá chính
Tên điểm: kiểu chuỗi, bắt buộc nhập
Tên khác: kiểu chuỗi
Hệ số đánh giá (%): kiểu số thập phân
Trạng thái: 1-Còn sử dụng, 0-Không còn sử dụng`);
    await catalog.getByRole('button',{name:'Tách trường'}).click();
    const fieldRows=catalog.locator('.catalog-description-table tbody tr');
    check(await fieldRows.count()===7,'Description rules expand period/year and keep every declared field');
    check((await Promise.all([0,1,2,3,4,5,6].map(index=>fieldRows.nth(index).locator('td').first().locator('input').inputValue()))).join(',')===
      'ky_hl,nam_hl,ma_diem,ten_diem,ten_diem2,he_so_danh_gia,status',
      'Description rules generate predictable ERP field names');
    check((await fieldRows.nth(2).getByRole('button',{name:'Kiểu SQL 3'}).textContent()).includes('char') &&
      await fieldRows.nth(2).getByLabel('Kích thước 3').inputValue()==='16' &&
      (await fieldRows.nth(5).getByRole('button',{name:'Kiểu SQL 6'}).textContent()).includes('numeric') &&
      await fieldRows.nth(5).getByLabel('Kích thước 6').inputValue()==='19,5',
      'Description rules apply char(16) to codes and numeric(19,5) to decimals');
    check(await fieldRows.nth(3).getByLabel('Bắt buộc 4').isChecked() &&
      await fieldRows.nth(6).getByLabel('Mặc định 7').inputValue()==='1',
      'Description rules preserve required and status defaults');
    await fieldRows.nth(2).getByRole('button',{name:'Kiểu SQL 3'}).click();
    check(await page.locator('.select-options-floating').isVisible(),'Catalog SQL types use the LSCode floating dropdown');
    await page.keyboard.press('Escape');
    const modeTop=await catalog.locator('.catalog-mode').evaluate(element=>element.getBoundingClientRect().top);
    const footerBottom=await catalog.locator('.catalog-description-footer').evaluate(element=>element.getBoundingClientRect().bottom);
    await catalog.locator('.catalog-source-scroll').evaluate(element=>element.scrollTop=element.scrollHeight);
    check(await catalog.locator('.catalog-mode').evaluate(element=>element.getBoundingClientRect().top)===modeTop &&
      await catalog.locator('.catalog-description-footer').evaluate(element=>element.getBoundingClientRect().bottom)===footerBottom,
      'Catalog mode bar and actions stay fixed while the content scrolls');
    await catalog.screenshot({path:out+'/catalog-description.png',animations:'disabled'});
    await page.setViewportSize({width:375,height:700});
    check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
      'Create-from-description does not overflow the 375px viewport');
    await catalog.screenshot({path:out+'/catalog-description-mobile.png',animations:'disabled'});
    await page.setViewportSize({width:1440,height:1000});
    await catalog.getByRole('button',{name:'Thiết kế bảng SQL'}).click();
    const discard=page.getByRole('dialog',{name:'Bỏ bản nháp?'});
    await discard.waitFor();
    check(await discard.getByText('Bản nháp danh mục chưa được lưu',{exact:false}).isVisible(),
      'Catalog uses an LSCode confirmation instead of a system dialog');
    await discard.getByRole('button',{name:'Bỏ thay đổi'}).click();
    check(await catalog.getByRole('button',{name:'Thiết kế bảng SQL'}).getAttribute('aria-pressed')==='true',
      'Create catalog keeps the SQL designer available');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--source-collection-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.getByRole('button',{name:'Nhân viên',exact:true}).dblclick();
    const sourceFile=page.locator('.project-file-tree').getByTitle('C:\\Fixture\\App_Data\\Controllers\\Grid\\nhanvien.f',{exact:true});
    await sourceFile.waitFor();
    await sourceFile.click({button:'right'});
    await page.getByRole('menuitem',{name:'Source Collection',exact:true}).click();
    const collection=page.getByRole('dialog',{name:'Source Collection',exact:true});
    const versionSelect=collection.getByRole('button',{name:'Phiên bản',exact:true});
    await versionSelect.click();
    const versionList=collection.getByRole('tree',{name:'Phiên bản',exact:true});
    const groups=versionList.locator('.select-option-group-toggle');
    check((await groups.allTextContents()).join('|')==='FAW|FBO-FBI',
      'Source Collection renders one parent node for each major version group');
    check(await versionList.getByText(/ZZZCHÉP/).count()===0,
      'Source Collection excludes ZZZ instruction folders from the version tree');
    check(await groups.filter({hasText:'FAW'}).getAttribute('aria-expanded')==='true' &&
      await groups.filter({hasText:'FBO-FBI'}).getAttribute('aria-expanded')==='false' &&
      (await versionList.locator('[data-select-option]').allTextContents()).map(text=>text.trim()).join('|')==='FAW30|FAW22',
      'The selected major group starts expanded while other branches stay collapsed');
    await groups.filter({hasText:'FBO-FBI'}).click();
    check((await versionList.locator('.select-option-branch').filter({hasText:'FBO-FBI'}).locator('[data-select-option]').allTextContents())
      .map(text=>text.trim()).join('|')==='FBOR2SP24.2.2|FBOR2SP23|FBOR2SP22.9',
      'Expanded branches sort versions from newest to oldest');
    const groupStyle=await groups.first().evaluate(element=>({
      weight:Number.parseInt(getComputedStyle(element).fontWeight,10),
      background:getComputedStyle(element).backgroundColor,
    }));
    check(groupStyle.weight>=700 && !['transparent','rgba(0, 0, 0, 0)'].includes(groupStyle.background),
      'Major version parent nodes use bold text and a background');
    check((await collection.locator('.select-options-floating').boundingBox()).width>=400,
      'The version tree opens in a wider selection area');
    await collection.getByRole('searchbox',{name:'Tìm phiên bản'}).fill('FBO-FBI');
    check((await versionList.locator('[data-select-option]').allTextContents()).map(text=>text.trim()).join('|')===
      'FBOR2SP24.2.2|FBOR2SP23|FBOR2SP22.9' && (await groups.allTextContents()).join('|')==='FBO-FBI',
      'Version search can filter by the major version heading');
    await page.screenshot({path:out+'/source-collection-version-groups.png',animations:'disabled'});
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--entity-peek-regression')){
    await page.evaluate(()=>{window.__entityFixture=true;});
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Mở file',exact:true}).first().click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='document.openMany'));
    const mainEditor=page.locator('.editor-group.focused .monaco-editor');
    await mainEditor.waitFor();
    await page.waitForFunction(()=>document.querySelector('.editor-group.focused .view-lines')?.textContent.includes('UnitBeforeInsert'));
    await mainEditor.click({position:{x:180,y:35}});
    await page.keyboard.press('Control+f');
    await page.keyboard.insertText('&UnitBeforeInsert;');
    await page.keyboard.press('Escape');
    await page.keyboard.press('F12');
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='xml.include'));
    check(true,'F12 requests entity resolution from the active XML editor');
    check(await page.evaluate(()=>window.__nativeCalls.findLast(call=>call.method==='xml.include')?.payload.text.includes('&UnitBeforeInsert;')),
      'Entity resolution receives the active XML buffer');
    const peeks=page.locator('.entity-peek');
    const rootPeek=peeks.first();
    await rootPeek.waitFor();
    check(await page.locator('dialog[open]').count()===0 &&
      await rootPeek.getByText('UnitBeforeInsert',{exact:true}).isVisible() &&
      await rootPeek.getByText(/UnitBeforeInsert\.txt/).isVisible(),
      'F12 opens an anchored entity callout with its source path instead of a modal');
    check(await page.evaluate(()=>{
      const background=document.querySelector('.editor-group.focused .monaco-editor');
      const heading=document.querySelector('.entity-peek-heading');
      const backgroundBlocked=background&&!background.dispatchEvent(new WheelEvent('wheel',{deltaY:160,bubbles:true,cancelable:true}));
      const insideAllowed=heading&&heading.dispatchEvent(new WheelEvent('wheel',{deltaY:160,bubbles:true,cancelable:true}));
      return document.body.classList.contains('entity-peek-scroll-locked')&&
        Boolean(document.querySelector('.entity-peek-scroll-lock'))&&backgroundBlocked&&insideAllowed;
    }),'Entity callout locks background scrolling while keeping its own content scrollable');
    check(await rootPeek.locator('.view-lines').textContent().then(text=>
      text.includes('&Job.Nested.Key.a;')&&!text.includes('<!ENTITY')),
      'Entity callout renders only the resolved entity body');
    const rootPeekEditor=rootPeek.locator('.monaco-editor');
    await rootPeekEditor.click({position:{x:220,y:35}});
    await page.keyboard.press('Control+Home');
    for(let index=0;index<'if exists(select 1 where &J'.length;index++)await page.keyboard.press('ArrowRight');
    check(await page.evaluate(()=>document.activeElement instanceof HTMLElement&&Boolean(document.activeElement.closest('.entity-peek'))),
      'The nested entity editor keeps keyboard focus');
    await page.keyboard.press('F12');
    await page.waitForFunction(()=>window.__nativeCalls.filter(call=>call.method==='xml.include').length>=2);
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='xml.include').at(-1)?.payload.text.includes('&Job.Nested.Key.a;')),
      'F12 in the callout resolves against the displayed entity source');
    await page.waitForFunction(()=>document.querySelectorAll('.entity-peek').length===2);
    const childPeek=peeks.nth(1);
    await childPeek.locator('.entity-peek-identity strong').filter({hasText:'Job.Nested.Key.a'}).waitFor();
    await page.waitForFunction(value=>[...document.querySelectorAll('.entity-peek')].at(-1)?.querySelector('.view-lines')?.textContent.replace(/\s/g,' ').includes(value),
      "((ma_vv like rtrim(@ma_vv) + '%'))");
    check(await rootPeek.getByText('UnitBeforeInsert',{exact:true}).isVisible() &&
      await childPeek.locator('.view-lines').textContent().then(text=>
        text.replace(/\s/g,' ').includes("((ma_vv like rtrim(@ma_vv) + '%'))")&&!text.includes('<!ENTITY')),
      'F12 inside a callout keeps its parent and opens the nested entity in a child callout');
    check(await page.evaluate(({path,text})=>window.__nestedEntityPayload?.contextPath===path&&
      window.__nestedEntityPayload?.contextText===text,{path:'C:\\Fixture\\entity-main.xml',text:"<!DOCTYPE root [<!ENTITY % graph SYSTEM 'graph.dtd'>%graph;]><root>&UnitBeforeInsert;</root>"}),
      'Nested F12 retains the declaration graph of the root XML');
    await page.locator('.editors').screenshot({path:out+'/entity-peek-tree.png',animations:'disabled'});
    await childPeek.getByLabel('Hiện toàn bộ file').check();
    await page.waitForFunction(()=>[...document.querySelectorAll('.entity-peek')].at(-1)?.querySelector('.view-lines')?.textContent.replace(/\s/g,' ').includes('<!ENTITY UnitBeforeInsert'));
    check(true,'The explicit option switches the callout to the entire source file');
    await childPeek.screenshot({path:out+'/entity-peek.png',animations:'disabled'});
    await page.locator('.entity-peek-scroll-lock').click({position:{x:5,y:100}});
    await page.waitForFunction(()=>document.querySelectorAll('.entity-peek').length===1);
    check(await rootPeek.getByText('UnitBeforeInsert',{exact:true}).isVisible(),
      'One outside click closes only the newest callout');
    await rootPeekEditor.click({position:{x:220,y:35}});
    await page.keyboard.press('Control+Home');
    for(let index=0;index<'if exists(select 1 where &J'.length;index++)await page.keyboard.press('ArrowRight');
    await page.keyboard.press('F12');
    await page.waitForFunction(()=>document.querySelectorAll('.entity-peek').length===2);
    await page.getByRole('button',{name:'Tìm file, lệnh và công cụ',exact:true}).click();
    await page.getByRole('dialog',{name:'Bảng lệnh'}).getByRole('button',{name:'Đóng',exact:true}).click();
    check(await page.locator('.entity-peek').count()===2,'Toolbar works while entity callouts are open');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.querySelectorAll('.entity-peek').length===1);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>document.querySelectorAll('.entity-peek').length===0);
    check(await page.evaluate(()=>!document.body.classList.contains('entity-peek-scroll-locked')),
      'Escape closes one callout at a time and releases the scroll lock after the last');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--xml-panel-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Kết quả',exact:true}).click();
    await page.getByRole('button',{name:'Mở file',exact:true}).first().click();
    const xmlTab=page.getByRole('tab',{name:'fixture.xml',exact:true});
    await xmlTab.waitFor();
    check(await page.locator('#results-panel').evaluate(element=>element.classList.contains('collapsed')),
      'Opening XML temporarily collapses the bottom panel');
    await page.getByRole('button',{name:'Kết quả',exact:true}).click();
    await page.getByRole('button',{name:'File mới',exact:true}).click();
    await xmlTab.click();
    check(await page.locator('#results-panel').evaluate(element=>element.classList.contains('collapsed')),
      'Returning to an existing XML tab collapses the bottom panel again');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--controller-copy-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.getByRole('button',{name:'Nhân viên',exact:true}).dblclick();
    const group=page.locator('.controller-group').filter({has:page.getByText('nhanvien.f',{exact:true})});
    const select=group.getByRole('button',{name:'Chọn',exact:true});
    await select.waitFor();
    await group.getByText('NhanVien.xlsx',{exact:true}).waitFor();
    check(await group.getByRole('checkbox').count()===0, 'Primary includes the direct template and selection mode is initially off');
    await select.click();
    const folder=group.getByRole('checkbox',{name:'Chọn Filter',exact:true});
    await folder.focus();
    await page.keyboard.press('Space');
    const xml=group.getByRole('checkbox',{name:'Chọn nhanvien.xml',exact:true});
    check(await xml.isChecked() && await folder.isChecked(), 'Keyboard folder selection checks its loaded files');
    await xml.uncheck();
    check(await folder.evaluate(node=>node.indeterminate),'Unchecking one file makes its folder partially selected');
    await group.getByRole('checkbox',{name:'Chọn nhanvien.aspx',exact:true}).check();
    await group.getByRole('button',{name:'Tìm thêm',exact:true}).click();
    const extra=group.getByRole('region',{name:'Source tìm thêm',exact:true});
    await extra.waitFor();
    check(await group.getByRole('checkbox',{name:'Chọn nhanvien.f',exact:true}).first().isChecked() &&
      await extra.getByRole('checkbox',{name:'Chọn nhanvien.f',exact:true}).first().isChecked()===false,
      'Find more preserves previous checks and leaves newly discovered files unchecked');
    await group.getByRole('button',{name:'Sao chép 2 file…',exact:true}).click();
    const modal=page.getByRole('dialog',{name:'Sao chép file',exact:true});
    await modal.getByLabel('Dự án đích',{exact:true}).selectOption('other');
    const destination=modal.getByLabel('Thư mục đích',{exact:true});
    check(await destination.inputValue()==='C:\\Other\\Web','Project code chooses its Web destination');
    await modal.getByRole('checkbox',{name:'Đường dẫn Mobile',exact:true}).check();
    check(await destination.inputValue()==='C:\\Other\\Mobile','Mobile changes only the destination');
    await modal.getByLabel('Tên đích cho nhanvien.f',{exact:true}).fill('nhanvien-copy.f');
    const overwrite=modal.getByRole('checkbox',{name:'Ghi đè nhanvien.f',exact:true});
    await overwrite.waitFor();
    check(!await overwrite.isChecked(),'Existing files require an explicit overwrite choice');
    await overwrite.check();
    await modal.getByRole('button',{name:'Sao chép',exact:true}).click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='controller.copy.execute'));
    const copy=await page.evaluate(()=>window.__nativeCalls.find(call=>call.method==='controller.copy.execute').payload);
    check(copy.root==='C:\\Fixture'&&copy.destination==='C:\\Other\\Mobile'&&copy.files.length===2&&
      copy.files.some(file=>file.fileName==='nhanvien-copy.f'&&file.overwriteToken==='fixture-overwrite-token')&&
      copy.files.some(file=>file.path.endsWith('nhanvien.aspx')&&!file.overwriteToken),
      'Copy sends only checked files, the requested destination name, and confirmation for the conflict');
    await modal.locator('[data-copy-status="copied"]').first().waitFor();
    check(await modal.locator('[data-copy-status="copied"]').count()===2,'The result shows a status for each copied file');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--staged-source-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.evaluate(()=>{window.__holdPrimary=true;});
    await page.getByRole('button',{name:'Nhân viên',exact:true}).dblclick();
    const filename='C:\\Fixture\\App_Data\\Controllers\\Filter\\nhanvien.f';
    const tree=page.locator('.project-file-tree');
    const earlyFile=tree.getByTitle(filename,{exact:true});
    await earlyFile.waitFor();
    const group=page.locator('.controller-group').filter({has:earlyFile});
    const findMore=page.getByRole('button',{name:'Tìm thêm',exact:true});
    check(await group.locator('.project-file-tree .tree-row').first().getAttribute('title')==='C:\\Fixture\\Main\\nhanvien.aspx' &&
      await group.locator('.tree-children > :last-child').last().getByRole('button',{name:'Tìm thêm',exact:true}).count()===1,
      'Main source precedes controller folders and Find more is last');
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='project.controller')
      .every(call=>call.payload.primaryOnly===true)), 'Browsing a menu requests only primary source');
    await earlyFile.click();
    await page.getByRole('tab',{name:/nhanvien\.f/}).waitFor();
    await page.locator('.monaco-editor').first().waitFor();
    const progress=group.getByRole('status').filter({hasText:'Đang bổ sung source chính…'});
    check(await progress.getByText('2 file',{exact:true}).isVisible() &&
      await group.getByTitle(/\\Grid\\nhanvien\.f$/i).count()===0,
      'Preview files can open while the remaining primary files are still loading');
    await page.evaluate(()=>window.__nextPrimary());
    await group.getByTitle(/\\Grid\\nhanvien\.f$/i).waitFor();
    check(await progress.getByText('4 file',{exact:true}).isVisible() && await findMore.isDisabled() &&
      await earlyFile.isVisible() && await group.getByTitle(/\\Grid\\nhanvien\.xml$/i).count()===0,
      'An intermediate batch adds files and updates the count before primary discovery completes');
    await page.evaluate(()=>{window.__holdPrimary=false;window.__releasePrimary();});
    await group.getByTitle(/\\Grid\\nhanvien\.xml$/i).waitFor();
    await progress.waitFor({state:'hidden'});
    await check(await earlyFile.isVisible(),'Completing primary source keeps files from the preview');
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='project.controller'&&!call.payload.primaryOnly)),
      'File can open in Monaco before the full controller scan is requested');
    await findMore.click();
    await page.getByRole('button',{name:'Đang tìm thêm…',exact:true}).waitFor();
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.getByRole('button',{name:'Bộ phận',exact:true}).dblclick();
    await findMore.click();
    await page.waitForFunction(()=>{
      const first=window.__nativeCalls.find(call=>call.method==='project.controller'&&call.payload.link==='nhanvien.aspx'&&!call.payload.primaryOnly);
      return window.__nativeCalls.some(call=>call.method==='operation.cancel'&&call.payload.requestId===first?.requestId)&&
        typeof window.__releaseController?.['bophan.aspx']==='function';
    });
    await page.evaluate(()=>{
      window.__releaseController['nhanvien.aspx']();
      window.__releaseController['bophan.aspx']();
    });
    const template='C:\\Fixture\\App_Data\\Controllers\\Templates\\Excel\\bophan_01.xlsx';
    const extra=page.getByRole('region',{name:'Source tìm thêm',exact:true});
    await extra.getByTitle(template,{exact:true}).click();
    check(await extra.evaluate(element=>element.previousElementSibling?.getAttribute('aria-label')==='Source chính' &&
      element.nextElementSibling?.classList.contains('controller-source-footer')), 'Related files appear below primary folders and above Find more');
    await page.waitForFunction(path=>window.__nativeCalls.some(call=>call.method==='workspace.openTemplate'&&call.payload.path===path),template);
    check(await page.getByRole('tab',{name:/nhanvien\.f/}).isVisible() &&
      await tree.getByTitle(/nhanvien_01\.xlsx$/).count()===0,
      'Switching functions ignores obsolete full results, preserves open tabs and opens templates externally');
    await page.keyboard.press('Control+Shift+p');
    await page.getByRole('textbox',{name:'Tìm lệnh hoặc file'}).fill('Generate Update');
    await page.getByRole('dialog').getByRole('button',{name:/^Generate Update/}).click();
    const panel=page.getByRole('tabpanel',{name:'Generate Update'});
    await panel.getByRole('button',{name:'Thêm',exact:true}).click();
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.getByRole('button',{name:'Nhân viên',exact:true}).dblclick();
    const generate=panel.getByRole('button',{name:'Generate Update',exact:true});
    await panel.getByRole('button',{name:'Tìm thêm',exact:true}).waitFor();
    check(await generate.isEnabled(),'Opening primary ERP source leaves Generate Update available');
    await panel.getByRole('button',{name:'Tìm thêm',exact:true}).click();
    await panel.getByText('Đang tìm thêm source…',{exact:true}).waitFor();
    await panel.getByRole('textbox',{name:'File Path',exact:true}).fill(filename);
    await generate.click();
    await page.waitForFunction(file=>window.__nativeCalls.some(call=>call.method==='advanceNote.generateUpdate'&&
      call.payload.item.sourceFiles.length===1&&call.payload.item.sourceFiles[0]===file),filename);
    await panel.getByRole('textbox',{name:'Đường dẫn gói update',exact:true}).waitFor();
    check(await panel.getByText('Đang tìm thêm source…',{exact:true}).isVisible(),
      'Generate Update packages the selected file while the optional source scan is pending');
    await page.evaluate(()=>window.__releaseController['nhanvien.aspx']());
    await panel.getByText('Đang tìm thêm source…',{exact:true}).waitFor({state:'hidden'});
    const priorReportScans=await page.evaluate(()=>window.__nativeCalls.filter(call=>
      call.method==='project.controller'&&call.payload.link==='bophan.aspx'&&!call.payload.primaryOnly).length);
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.getByRole('button',{name:'Bộ phận',exact:true}).dblclick();
    await page.waitForFunction(count=>window.__nativeCalls.filter(call=>
      call.method==='project.controller'&&call.payload.link==='bophan.aspx'&&!call.payload.primaryOnly).length===count+1,priorReportScans);
    await panel.getByText('Đang tìm thêm source…',{exact:true}).waitFor();
    check(await generate.isEnabled(),'Automatic report source scanning leaves Generate Update available');
    await page.evaluate(()=>window.__releaseController['bophan.aspx']());
    await panel.getByText('Đang tìm thêm source…',{exact:true}).waitFor({state:'hidden'});
    const measures=['erp.project.web','erp.controller.first','erp.controller.primary','erp.file.editor','erp.controller.complete'];
    await page.waitForFunction(names=>names.every(name=>performance.getEntriesByName(name).length>0),measures);
    check(true,'Web menu, first files, primary tree, editor and full tree have separate timing marks');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--controller-diagnostics-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    const menuEntry=page.getByRole('button',{name:'Nhân viên',exact:true});
    await menuEntry.click();
    check(await menuEntry.getAttribute('aria-current')==='page' &&
      await page.evaluate(()=>!window.__nativeCalls.some(c=>c.method==='project.controller')),
    'A single click selects the ERP menu without loading source');
    await menuEntry.dblclick();
    const diagnosticPath='C:\\Fixture\\App_Data\\Controllers\\Filter\\nhanvien.xml';
    const fileTree=page.locator('.project-file-tree');
    const diagnosticFile=fileTree.getByTitle(diagnosticPath,{exact:true});
    await diagnosticFile.waitFor();
    await page.getByRole('button',{name:'Tìm thêm',exact:true}).click();
    await page.waitForFunction(path=>[...document.querySelectorAll('button[title]')]
      .some(button=>button.title===path&&button.getAttribute('aria-invalid')==='true'),diagnosticPath);
    check(await diagnosticFile.getAttribute('data-diagnostic')==='error',
      'Controller scan marks the undeclared-entity file in red');
    const controllerNotice=page.locator('.table-notice').filter({hasText:'Khai báo controller chưa hợp lệ'});
    await controllerNotice.waitFor();
    check((await controllerNotice.textContent()).includes('MissingEntity')&&
      (await controllerNotice.textContent()).includes(diagnosticPath),
      'Find more reports the missing declaration and exact file');
    await diagnosticFile.click();
    const banner=page.locator('.editor-diagnostic-banner').filter({hasText:'MissingEntity'});
    await banner.waitFor();
    check((await banner.textContent()).includes('Dòng 2, cột 3')&&
      (await banner.textContent()).includes(diagnosticPath),
      'Invalid controller shows a banner with entity, line, column, and path');
    await page.screenshot({path:out+'/controller-diagnostics-error.png',animations:'disabled'});
    await page.locator('.editor-group.focused .monaco-editor').click({position:{x:160,y:48}});
    await page.keyboard.press('Control+Home');
    await page.keyboard.insertText('<!DOCTYPE root [<!ENTITY MissingEntity "đã khai báo">]>\r\n');
    await page.waitForFunction(path=>window.__nativeCalls.some(call=>call.method==='xml.diagnostics'&&
      call.payload.path===path&&call.payload.text.includes('<!ENTITY MissingEntity ')),diagnosticPath);
    await banner.waitFor({state:'detached'});
    await page.waitForFunction(path=>[...document.querySelectorAll('button[title]')]
      .some(button=>button.title===path&&!button.hasAttribute('aria-invalid')),diagnosticPath);
    await controllerNotice.waitFor({state:'detached'});
    check(true,'Correct declaration clears the banner and red file state');
    await page.screenshot({path:out+'/controller-diagnostics.png',animations:'disabled'});
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--profiler-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'SQL mới',exact:true}).click();
    await testProfiler();
    await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
    await page.getByRole('button',{name:'SQL và công cụ',exact:true}).click();
    await page.getByRole('button',{name:'Chọn PROFILER.EXE',exact:true}).click();
    await page.waitForFunction(expected => Array.from(document.querySelectorAll('dialog input'))
      .some(input => input.value === expected), 'C:\\CustomSSMS\\PROFILER.EXE');
    check(await page.getByLabel('SQL Profiler (PROFILER.EXE)').inputValue()==='C:\\CustomSSMS\\PROFILER.EXE',
      'Settings still allows selecting another PROFILER.EXE');
    await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
    await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='settings.save' &&
      c.payload.settings.profiler18Path==='C:\\CustomSSMS\\PROFILER.EXE'));
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--sql-success-message-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'SQL mới',exact:true}).click();
    await page.locator('.monaco-editor').first().click({position:{x:160,y:35}});
    await page.keyboard.insertText('ALTER PROCEDURE dbo.StoreFixture AS SELECT 1;');
    await page.keyboard.press('F5');
    const messagePanel=page.locator('#results-panel .messages');
    await messagePanel.getByText('Các lệnh đã được thực hiện thành công.',{exact:true}).waitFor();
    check(await page.locator('#results-panel').getByRole('button',{name:'Thông báo',exact:true}).getAttribute('aria-selected')==='true',
      'F5 switches to Messages when a stored procedure script finishes without a result set');
    check((await messagePanel.textContent()).trim()==='Các lệnh đã được thực hiện thành công.',
      'Successful stored procedure execution shows the Vietnamese completion message');
    check(await messagePanel.locator('.messages-success').evaluate(el=>getComputedStyle(el).color)==='rgb(0, 122, 85)',
      'SQL completion uses the green success color');
    await page.locator('.monaco-editor').first().click({position:{x:160,y:35}});
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText('SELECT 1 AS value;');
    await page.keyboard.press('F5');
    await page.locator('#results-panel .data-grid').waitFor();
    check(await page.locator('#results-panel .panel-tabs button').filter({hasText:'Kết quả'}).first().getAttribute('aria-selected')==='true',
      'A query with a result set still stays on the Results tab');
    await page.getByRole('button',{name:'Xuất CSV',exact:true}).click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='text.export' &&
      call.payload.name==='results.csv' && call.payload.text.charCodeAt(0)===0xfeff &&
      call.payload.text.includes('Tiếng Việt')));
    check(true,'CSV export sends a UTF-8 BOM and preserves Vietnamese text');
    await page.locator('#results-panel').getByRole('button',{name:'Thông báo',exact:true}).click();
    check(await messagePanel.evaluate(el=>el.firstChild.textContent==='Query fixture' && getComputedStyle(el).color==='rgb(0, 0, 0)'),
      'SQL Server informational text stays black alongside the completion message');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--sql-error-routing-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'SQL mới',exact:true}).click();
    await page.locator('.monaco-editor').first().click({position:{x:160,y:35}});
    await page.keyboard.insertText('CREATE SEQUENCE INVALID_SEQUENCE_FIXTURE AS INT;');
    await page.keyboard.press('F5');
    const sqlError="Unknown object type 'SEQUENCE' used in a CREATE, DROP, or ALTER statement.";
    const resultsPanel=page.locator('#results-panel');
    await resultsPanel.locator('.messages').getByText(sqlError,{exact:true}).waitFor();
    check(await resultsPanel.locator('.messages').evaluate(el=>getComputedStyle(el).color)==='rgb(193, 0, 7)',
      'SQL error text uses the red error color');
    check(await resultsPanel.getByRole('button',{name:'Thông báo',exact:true}).getAttribute('aria-selected')==='true' &&
      await page.locator('.editor-diagnostic-banner').count()===0 &&
      await page.locator('.table-notice[role="alert"]').count()===0,
      'SQL execution errors open Messages below without using an editor banner or global notice');
    await resultsPanel.getByRole('button',{name:/^Vấn đề/}).click();
    await resultsPanel.locator('.tool-list button').filter({hasText:sqlError}).waitFor();
    check(await resultsPanel.getByRole('button',{name:/^Vấn đề/}).textContent().then(text=>text.includes('1')),
      'SQL line diagnostics remain available in the Problems panel');
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.getByRole('button',{name:'Nhân viên',exact:true}).dblclick();
    const diagnosticPath='C:\\Fixture\\App_Data\\Controllers\\Filter\\nhanvien.xml';
    const diagnosticFile=page.locator('.project-file-tree').getByTitle(diagnosticPath,{exact:true});
    await diagnosticFile.waitFor();
    await diagnosticFile.click();
    const entityBanner=page.locator('.editor-diagnostic-banner').filter({hasText:'MissingEntity'});
    await entityBanner.waitFor();
    check((await entityBanner.textContent()).includes(diagnosticPath),
      'Undeclared XML entities still use the persistent editor banner');
    await page.getByRole('tab',{name:/^Untitled-.*\.sql/}).click();
    await resultsPanel.getByRole('button',{name:'Thông báo',exact:true}).click();
    await resultsPanel.locator('.messages').getByText(sqlError,{exact:true}).waitFor();
    check(await page.locator('.editor-diagnostic-banner').count()===0,
      'Returning to the SQL tab restores its error below without showing an editor banner');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--shortcut-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Tìm file, lệnh và công cụ',exact:true}).click();
    await page.getByRole('button',{name:'Chỉnh sửa phím tắt',exact:true}).click();
    await page.getByRole('searchbox',{name:'Tìm phím tắt'}).fill('Tạo file SQL');
    const shortcutInput=page.getByRole('textbox',{name:'Tạo file SQL phím 1',exact:true});
    await shortcutInput.click();
    await page.keyboard.press('Control+Alt+q');
    const capturedShortcut=await shortcutInput.inputValue();
    check(capturedShortcut==='Ctrl+Alt+Q','Shortcut editor captures the gesture: '+capturedShortcut);
    const shortcutSave=page.getByRole('button',{name:'Lưu thay đổi',exact:true});
    await shortcutSave.click();
    const shortcutError=page.locator('dialog .form-error');
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='settings.save' &&
      call.payload.saveShortcuts && call.payload.settings.shortcuts['file.new']?.[0]==='Ctrl+Alt+Q'),null,{timeout:4000})
      .catch(async err=>{throw new Error((await shortcutError.allTextContents()).join(' ') || err.message);});
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Tìm file, lệnh và công cụ',exact:true}).click();
    await page.getByRole('dialog',{name:'Bảng lệnh'}).getByText(/Ctrl\+Alt\+Q/).waitFor();
    check(errors.length===0,'Palette opens shortcut editing and shows the saved gesture');
  } else if(process.argv.includes('--menu-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    const menuSearch=page.getByRole('textbox',{name:'Tìm chức năng',exact:true});
    await menuSearch.fill('SYSTEMCONFIG.ASPX');
    await page.locator('.function-row .search-hit').getByText('Cấu hình hệ thống',{exact:true}).waitFor();
    check(await page.locator('.function-row .search-hit').count()===1,
      'Menu search matches the Main filename regardless of letter case');
    await menuSearch.clear();
    const menuParent=page.getByRole('button',{name:'Hệ thống',exact:true});
    await menuParent.click();
    const menuChild=page.getByRole('button',{name:'Cấu hình hệ thống',exact:true});
    await menuChild.dblclick();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='project.controller'&&call.payload.link==='systemconfig.aspx'));
    const selectedMenuRow=menuChild.locator('xpath=..');
    const fileNav=page.getByRole('button',{name:'File',exact:true});
    check(await fileNav.getAttribute('aria-selected')==='true' && !(await menuChild.isVisible()),
      'Selecting a function switches to the File tab and shows its controller tree');
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    check(await menuParent.getAttribute('aria-expanded')==='true' &&
      await selectedMenuRow.getAttribute('data-selected')==='true' &&
      await menuChild.evaluate(element=>Number.parseInt(getComputedStyle(element).fontWeight,10)>=700),
      'Returning to Functions keeps its parent expanded and emphasizes the selected menu row');
    await page.getByRole('button',{name:'menu-child',exact:true}).click();
    await page.getByRole('tab',{name:/Menu ERP.*menu-child/}).waitFor();
    check(await page.getByRole('tab',{name:'systemconfig.aspx',exact:true}).count()===0,
      'Clicking the Web menu ID opens the F3 editor');
    await menuChild.dblclick();
    const childMain=page.locator('.project-file-tree').getByTitle('C:\\Fixture\\Main\\systemconfig.aspx',{exact:true});
    await childMain.click();
    await page.getByRole('tab',{name:'systemconfig.aspx',exact:true}).waitFor();
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    const opensBeforeMenuBrowse=await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='document.open').length);
    await menuChild.dblclick();
    check(await fileNav.getAttribute('aria-selected')==='true' &&
      await childMain.getAttribute('aria-current')===null &&
      await page.evaluate(before=>window.__nativeCalls.filter(call=>call.method==='document.open').length===before,opensBeforeMenuBrowse),
      'Clicking the function name switches to File without selecting Main');
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await menuChild.click({button:'right'});
    const refreshMenu=page.getByRole('button',{name:'Làm mới menu',exact:true});
    await refreshMenu.waitFor();
    await refreshMenu.click();
    await page.getByRole('button',{name:'Menu vừa thêm',exact:true}).waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='project.commands'&&call.payload.kind==='web'&&call.payload.refresh===true)) &&
      await menuParent.getAttribute('aria-expanded')==='true' &&
      await selectedMenuRow.getAttribute('data-selected')==='true',
      'Context refresh reloads newly added menus without resetting expansion or selection');
    await testMenuEditor(page.getByRole('button',{name:'Nhân viên',exact:true}));
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--dir-preview-regression')){
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.locator('dialog').waitFor({state:'detached'});
    await page.getByRole('button',{name:'Mở file',exact:true}).first().click();
    await page.getByRole('tab',{name:'fixture.xml',exact:true}).waitFor();
    const openPreview=page.getByRole('button',{name:'Xem trước Grid / Dir',exact:true});
    await openPreview.click();
    const grid=page.getByRole('dialog',{name:'Xem trước Grid',exact:true});
    const columns=grid.getByRole('columnheader');
    await columns.first().waitFor();
    check((await grid.locator('.grid-preview-toolbar > *').allTextContents()).join(',')===
      'Mới,Sửa,Xoá,|,Tìm,xem,Chép dữ liệu',
      'Grid preview shows the Vietnamese toolbar captions and the pipe separator in order');
    check((await columns.allTextContents()).filter(Boolean).join('|')==='Mã nhân viên|Họ và tên|Bộ phận'&&
      await columns.first().evaluate(cell=>cell.getAttribute('aria-label')==='Số thứ tự'),
      'Grid preview keeps the declared column order after the row number');
    check(await grid.locator('tbody tr').count()===4&&
      await columns.nth(1).evaluate(cell=>Math.abs(cell.getBoundingClientRect().width-110)<2),
      'Grid preview renders the configured column width and four layout rows');
    await grid.screenshot({path:out+'/grid-preview-columns.png',animations:'disabled'});
    await grid.getByRole('button',{name:'Đóng',exact:true}).click();
    await page.evaluate(()=>window.__typedPreview=true);
    await openPreview.click();
    const dir=page.getByRole('dialog',{name:'Xem trước Dir',exact:true});
    await dir.getByRole('heading',{name:'Bố cục Dir mẫu'}).waitFor();
    check(await dir.getByRole('checkbox',{name:'Đang dùng',exact:true}).isVisible(),
      'Dir preview shows the Boolean control');
    check(await dir.locator('input[type=date]').isVisible()&&await dir.locator('textarea[rows="3"]').isVisible(),
      'Dir preview uses date and multiline controls');
    check(await dir.locator('.dir-preview-row').nth(1).evaluate(row=>row.style.gridTemplateColumns.includes('240px')),
      'Dir preview applies widths from the active width declaration');
    check(await dir.locator('.grid-preview-toolbar .erp-preview-break').count()===1 &&
      await dir.locator('.erp-preview-toolbar-item svg').count()===2,
      'Green toolbar shows icons and a full-width horizontal Break');
    check(await dir.locator('.dir-preview-layout hr').count()===1 &&
      (await dir.locator('.dir-preview-caption-row .dir-preview-column-caption').allTextContents()).join('|')==='Ngoại tệ|Hạch toán',
      'Dir footer uses a rule and displays plain currency captions');
    check(await dir.getByText('Dòng cuối',{exact:true}).evaluate(element=>
      element.getBoundingClientRect().top>document.querySelector('.dir-preview-tabs').getBoundingClientRect().bottom),
      'Dir category -1 displays below the category tabs');
    await dir.screenshot({path:out+'/dir-preview-controls.png',animations:'disabled'});
    await page.setViewportSize({width:375,height:800});
    await dir.screenshot({path:out+'/dir-preview-controls-narrow.png',animations:'disabled'});
    check(await page.evaluate(()=>document.documentElement.scrollWidth===window.innerWidth),
      'Narrow Dir preview keeps horizontal scrolling inside the dialog');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--studio-kinds-regression')){
    await page.getByRole('dialog',{name:'Dự án của bạn'}).getByRole('button',{name:'Đóng',exact:true}).click();
    await page.locator('.command-search').click();
    await page.getByRole('textbox',{name:'Tìm lệnh hoặc file'}).fill('Thiết kế template API');
    await page.getByRole('dialog').getByRole('button',{name:'Thiết kế template API',exact:true}).click();
    const openProject=page.getByRole('button',{name:'Mở project Studio',exact:true});
    await page.evaluate(()=>window.__studioManifestMissing=true);
    await openProject.click();
    const createProject=page.getByRole('dialog',{name:'Tạo project trong thư mục đã chọn?',exact:true});
    await createProject.getByRole('button',{name:'Hủy',exact:true}).click();
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='templateStudio.create')),
      'Canceling the missing manifest prompt does not create a project');
    await openProject.click();
    await createProject.getByRole('button',{name:'Tạo project',exact:true}).click();
    check(await page.evaluate(()=>window.__nativeCalls.findLast(call=>call.method==='templateStudio.open').payload.folder===
      window.__nativeCalls.findLast(call=>call.method==='templateStudio.create').payload.folder),
      'Creating from the missing manifest prompt reuses the selected folder');
    await page.getByRole('checkbox',{name:'Tự lưu',exact:true}).uncheck();
    const selectKind = async (kind) => {
      await page.getByRole('button',{name:'Loại template',exact:true}).click();
      await page.getByRole('option',{name:kind,exact:true}).click();
    };
    const templatePicker=page.getByRole('button',{name:'Template',exact:true});
    await templatePicker.click();
    check(await page.getByRole('option',{name:'GET · shared',exact:true}).isVisible()&&
      await page.getByRole('option',{name:'SET · shared',exact:true}).isVisible(),
      'All templates distinguishes GET and SET with the same code');
    await page.keyboard.press('Escape');
    const from = page.getByRole('textbox',{name:'From',exact:true});
    await selectKind('GET');
    await templatePicker.click();
    check(await page.getByRole('option',{name:'shared',exact:true}).count()===1,
      'GET filter keeps only templates from the GET group');
    await page.keyboard.press('Escape');
    const mapping=page.getByRole('tab',{name:'Test Mapping',exact:true});
    const sample=page.getByRole('textbox',{name:'Dữ liệu mẫu',exact:true});
    await mapping.click();
    check(await sample.inputValue()==='','GET template without a sample opens with an empty input');
    await sample.fill('{"code":"session-only"}');
    await page.getByRole('tab',{name:'Thiết kế',exact:true}).click();
    await from.fill('$.getFixture');
    await page.screenshot({path:out+'/studio-kind-get.png',animations:'disabled'});
    await selectKind('SET');
    check(await from.inputValue()==='$','Switching to SET selects the other template with the same code');
    await mapping.click();
    check(await sample.inputValue()==='{"code":"mẫu"}','SET shows its existing sample');
    await page.getByRole('tab',{name:'Thiết kế',exact:true}).click();
    await from.fill('$.setFixture');
    await page.getByRole('button',{name:'Lưu project',exact:true}).click();
    await page.waitForFunction(()=>window.__studioSaves?.length===1);
    check(await page.evaluate(()=>window.__studioSaves[0].templates.every(template=>
      template.tables[0].from===(template.kind==='get'?'$.getFixture':'$.setFixture'))),
      'GET and SET edits remain distinct and are both sent when saving');
    await selectKind('GET');
    check(await from.inputValue()==='$.getFixture','GET edits remain visible after changing the filter');
    await mapping.click();
    check(await sample.inputValue()==='{"code":"session-only"}','GET sample remains available in the active session after saving');
    await page.getByRole('tab',{name:'Thiết kế',exact:true}).click();
    const inspector=page.locator('.studio-inspector');
    check(await from.evaluate(input=>!!input.closest('.studio-design-sidebar')) && await inspector.isVisible() &&
      await inspector.getByRole('textbox',{name:'Default (JSON)',exact:true}).count()===0,
      'The table source is in the left column and the empty field inspector stays visible');
    await page.getByRole('button',{name:'Nhập field từ JSON',exact:true}).click();
    const importFields=page.getByRole('dialog',{name:'Nhập field từ JSON',exact:true});
    const input=importFields.getByRole('textbox',{name:'JSON mẫu cho bảng #Demo',exact:true});
    check(await input.evaluate(node=>node===document.activeElement),'JSON import focuses the labeled sample field');
    await input.fill('{');
    await importFields.getByRole('button',{name:'Xem trước field',exact:true}).click();
    await importFields.getByRole('alert').getByText('JSON không hợp lệ ở dòng 1.',{exact:true}).waitFor();
    check(await input.getAttribute('aria-invalid')==='true','Malformed JSON shows an inline error');
    await input.fill('"data": [{"code":"A01","quantity":2}]');
    await importFields.getByRole('button',{name:'Xem trước field',exact:true}).click();
    await importFields.getByRole('cell',{name:'$.quantity',exact:true}).waitFor();
    await importFields.getByText('$.data[*]',{exact:true}).waitFor();
    await page.setViewportSize({width:640,height:720});
    check(await importFields.evaluate(dialog=>dialog.getBoundingClientRect().right<=innerWidth),
      'The import dialog fits within a narrow window');
    await importFields.screenshot({path:out+'/studio-import-fields.png',animations:'disabled'});
    await page.setViewportSize({width:1440,height:1000});
    await importFields.getByRole('button',{name:'Thêm 1 field',exact:true}).click();
    check(await from.inputValue()==='$.data[*]' &&
      (await page.getByRole('button',{name:'Chế độ nguồn',exact:true}).textContent()).includes('Array'),
      'Applying a JSON data fragment updates the table source and mode');
    await page.getByRole('checkbox',{name:'Chọn quantity',exact:true}).check();
    await page.getByRole('button',{name:'Xóa field',exact:true}).click();
    const deleteField=page.getByRole('dialog',{name:'Xóa field?',exact:true});
    await deleteField.getByRole('button',{name:'Xóa field',exact:true}).click();
    await page.getByRole('checkbox',{name:'Chọn quantity',exact:true}).waitFor({state:'detached'});
    await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
    await page.getByRole('checkbox',{name:'Chọn quantity',exact:true}).waitFor();
    check(await page.getByRole('checkbox',{name:'Chọn Code',exact:true}).isVisible(),'Import, delete, and undo preserve existing fields');
    await page.getByRole('tab',{name:'JSON Preview',exact:true}).click();
    const previewJson=page.getByRole('textbox',{name:'JSON template',exact:true});
    await previewJson.fill('{}');
    const applyJson=page.getByRole('button',{name:'Áp dụng JSON vào thiết kế',exact:true});
    await applyJson.click();
    await page.getByRole('alert').getByText('Thiếu danh sách bảng.',{exact:true}).waitFor();
    const columns={ExpenseCode:{path:'$.ExpenseCode',type:'varchar(16)',key:true,required:true},
      Status:{path:'$.Status',type:'char(1)',required:true,default:1,allowedValues:['1','0']}};
    for(let i=0;i<20;i++)columns['Fixture'+i]={path:'$.fixture'+i,type:'int'};
    await previewJson.fill(JSON.stringify({template:'getExpense',version:2,execute:'dbo.usp_Fixture',
      tables:[{name:'#dmphi',from:'$.data[*]',mode:'array',rowKey:false,columns}]}));
    await applyJson.click();
    const replaceJson=page.getByRole('dialog',{name:'Dynamic Template Studio',exact:true});
    await replaceJson.getByRole('button',{name:'Tiếp tục',exact:true}).click();
    const tableNav=page.getByRole('navigation',{name:'Bảng',exact:true});
    await tableNav.getByRole('button',{name:'dmphi',exact:true}).waitFor();
    check(await tableNav.getByRole('button',{name:'Thêm bảng',exact:true}).evaluate(button=>
      button.getBoundingClientRect().bottom<=button.closest('nav').getBoundingClientRect().bottom),
      'The left sidebar preserves the table picker above the table properties');
    await page.getByRole('button',{name:'Status',exact:true}).click();
    check(await inspector.getByRole('textbox',{name:'Default (JSON)',exact:true}).inputValue()==='1' &&
      await inspector.getByRole('textbox',{name:'Giá trị chấp nhận',exact:true}).inputValue()==='1,0',
      'Applying runtime JSON populates the selected field properties in Design');
    await page.screenshot({path:out+'/studio-layout-runtime.png',animations:'disabled'});
    const grid=page.getByLabel('Danh sách field',{exact:true});
    const top=await inspector.evaluate(panel=>panel.getBoundingClientRect().top);
    await grid.evaluate(panel=>panel.scrollTop=panel.scrollHeight);
    check(await grid.evaluate(panel=>panel.scrollTop)>0 &&
      await inspector.evaluate(panel=>panel.getBoundingClientRect().top)===top,
      'Scrolling a long field list leaves the inspector fixed at the top of the right pane');
    await page.getByRole('button',{name:'Hoàn tác',exact:true}).click();
    await page.getByRole('button',{name:'Xóa template',exact:true}).click();
    const deleteTemplate=page.getByRole('dialog',{name:'Xóa template?',exact:true});
    await deleteTemplate.getByText(/GET “shared”/).waitFor();
    await deleteTemplate.getByRole('button',{name:'Xóa template',exact:true}).click();
    await page.getByText('Chưa có template GET.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Lưu project',exact:true}).click();
    await page.waitForFunction(()=>window.__studioSaves?.length===2 && window.__studioSaves[1].templates.length===1 &&
      window.__studioSaves[1].templates[0].kind==='set');
    check(true,'Deleting a GET template leaves the same-code SET template in the saved project');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--studio-discovery-regression')){
    await page.getByRole('dialog',{name:'Dự án của bạn'}).getByRole('button',{name:'Đóng',exact:true}).click();
    await page.locator('.command-search').click();
    await page.getByRole('textbox',{name:'Tìm lệnh hoặc file'}).fill('Thiết kế template API');
    await page.getByRole('dialog').getByRole('button',{name:'Thiết kế template API',exact:true}).click();
    await page.getByRole('button',{name:'Mở project Studio',exact:true}).click();
    await page.getByRole('button',{name:'Template',exact:true}).click();
    await page.getByRole('option',{name:/^(SET · )?existing$/}).waitFor();
    check(await page.getByRole('option',{name:/^(SET · )?registered$/}).isVisible(),
      'Studio shows registered and discovered templates together');
    await page.screenshot({path:out+'/studio-discovered-templates.png',animations:'disabled'});
    await page.getByRole('searchbox',{name:'Tìm template',exact:true}).fill('existing');
    await page.getByRole('option',{name:/^(SET · )?existing$/}).click();
    check((await page.getByRole('button',{name:'Template',exact:true}).textContent()).includes('existing'),
      'Studio finds and opens a template discovered on disk');
    const notice=page.locator('.table-notice').filter({hasText:'invalid.json'});
    await notice.waitFor();
    await notice.getByRole('button',{name:'Đóng thông báo'}).click();
    await notice.waitFor({state:'detached'});
    const from=page.getByRole('textbox',{name:'From',exact:true});
    check((await from.getAttribute('placeholder')).includes('$.header'),'Studio shows a JSONPath example in From');
    await page.evaluate(()=>window.__holdStudioSave=true);
    await from.fill('$.header');
    await page.waitForFunction(()=>window.__releaseStudioSave);
    check(await from.isEditable(),'Studio keeps inputs editable while autosave is pending');
    await from.fill('$.edited');
    const tableHeading=page.locator('.studio-table-settings .studio-name');
    await tableHeading.getByRole('button',{name:'Đổi tên bảng',exact:true}).click();
    const tableName=tableHeading.getByRole('textbox',{name:'Tên bảng mới',exact:true});
    check(await tableName.evaluate(input=>input===document.activeElement),'Studio focuses the inline table rename input');
    await tableName.fill('#Edited');
    await tableName.press('Enter');
    await tableHeading.getByText('#Edited',{exact:true}).waitFor();
    const fieldCell=page.locator('#studio-field-0 td:nth-child(3)');
    await fieldCell.getByRole('button',{name:'Đổi tên field Code',exact:true}).click();
    const fieldName=fieldCell.getByRole('textbox',{name:'Tên field mới',exact:true});
    await fieldName.fill('ItemCode');
    await page.screenshot({path:out+'/studio-inline-rename.png',animations:'disabled'});
    await fieldName.press('Enter');
    await page.getByRole('button',{name:'Đổi tên field ItemCode',exact:true}).waitFor();
    await page.evaluate(()=>{window.__holdStudioSave=false;window.__releaseStudioSave();});
    await page.waitForFunction(()=>window.__studioSaves?.length===2 &&
      window.__studioSaves[1].templates[1].tables[0].from==='$.edited' &&
      window.__studioSaves[1].templates[1].tables[0].name==='#Edited' &&
      window.__studioSaves[1].templates[1].tables[0].columns[0].name==='ItemCode');
    await page.waitForFunction(()=>[...document.querySelectorAll('.studio-project-toolbar button')]
      .some(button=>button.textContent==='Lưu project' && button.disabled));
    check(true,'Autosave follows the first pending write with the new From and inline names');
    await page.getByRole('checkbox',{name:'Tự lưu',exact:true}).uncheck();
    check(await page.locator('.studio-design-sidebar .studio-settings').isVisible(),
      'Template properties appear beneath the table list in the left pane');
    await page.getByRole('button',{name:'Template',exact:true}).click();
    await page.getByRole('option',{name:/^(SET · )?registered$/}).click();
    await page.getByRole('button',{name:'Template',exact:true}).click();
    await page.getByRole('option',{name:/^(SET · )?existing$/}).click();
    const inspector=page.locator('.studio-inspector');
    await inspector.getByRole('textbox',{name:'Default (JSON)',exact:true}).waitFor({state:'detached'});
    check(await inspector.isVisible(),'Switching templates clears the field controls without hiding the inspector');
    await page.locator('#studio-field-0 td:nth-child(5)').click();
    const defaultJson=inspector.getByRole('textbox',{name:'Default (JSON)',exact:true});
    check(await defaultJson.isVisible() && await page.evaluate(()=>
      document.querySelector('.studio-inspector').getBoundingClientRect().bottom <=
      document.querySelector('.studio-grid-scroll').getBoundingClientRect().top),
      'Clicking a field row outside its name shows its properties above the grid');
    await defaultJson.fill('{');
    await page.getByRole('button',{name:'Lưu project',exact:true}).click();
    const issues=page.getByRole('region',{name:'Lỗi khi lưu',exact:true});
    await issues.waitFor();
    await page.getByRole('button',{name:'Template',exact:true}).click();
    await page.getByRole('option',{name:/^(SET · )?registered$/}).click();
    await issues.getByRole('button',{name:/existing › #Edited › ItemCode › Default \(JSON\)/}).click();
    await page.waitForFunction(()=>document.activeElement?.getAttribute('data-studio-location')==='Default (JSON)');
    check(await defaultJson.getAttribute('aria-invalid')==='true','Clicking a save issue focuses and marks the affected input');
    await page.screenshot({path:out+'/studio-save-issues.png',animations:'disabled'});
    await defaultJson.fill('');
    await page.getByRole('button',{name:'Lưu project',exact:true}).click();
    await issues.waitFor({state:'detached'});
    await page.getByRole('button',{name:'Thêm template',exact:true}).click();
    const create=page.getByRole('dialog',{name:'Thêm template',exact:true});
    await create.getByRole('textbox',{name:'Mã template',exact:true}).fill('existing');
    await create.getByRole('button',{name:'Thêm',exact:true}).click();
    await create.getByRole('alert').waitFor();
    await create.getByRole('textbox',{name:'Mã template',exact:true}).fill('added.template');
    await create.getByRole('button',{name:'Thêm',exact:true}).click();
    await create.waitFor({state:'detached'});
    await page.getByRole('button',{name:'Đóng Dynamic Template Studio',exact:true}).click();
    const confirmation=page.getByRole('dialog',{name:'Dynamic Template Studio',exact:true});
    await confirmation.waitFor();
    await page.screenshot({path:out+'/studio-confirmation.png',animations:'disabled'});
    await confirmation.getByRole('button',{name:'Hủy',exact:true}).click();
    check(await page.getByRole('tab',{name:'Dynamic Template Studio',exact:true}).isVisible(),
      'Studio uses in-app notices, a validated template form and a cancellable confirmation');
    await page.getByRole('button',{name:'Đóng Dynamic Template Studio',exact:true}).click();
    await confirmation.getByRole('button',{name:'Tiếp tục',exact:true}).click();
    await page.getByRole('tab',{name:'Dynamic Template Studio',exact:true}).waitFor({state:'detached'});
    check(true,'Confirming discards the pending Studio edit and closes the tab');
  } else if(process.argv.includes('--db-object-startup-regression')){
    const codeAssets=()=>page.evaluate(()=>performance.getEntriesByType('resource')
      .map(entry=>new URL(entry.name).pathname));
    const loadedModule=(assets,name)=>assets.some(asset=>new RegExp('/'+name+'(?:-[^/]+)?\\.(?:tsx?|js)$').test(asset));
    const projectRow=page.locator('.project-row').filter({hasText:'Dự án thử UI'});
    await projectRow.waitFor();
    check(!loadedModule(await codeAssets(),'App'),'Project picker leaves the workbench unloaded');
    await page.evaluate(()=>{window.__holdProjectTargets=true;window.__holdWebMenu=true;window.__holdMobileMenu=true;});
    await projectRow.click();
    await page.getByRole('button',{name:'SQL mới',exact:true}).waitFor();
    await page.getByText('Đã kết nối .NET',{exact:true}).waitFor();
    await page.waitForFunction(()=>typeof window.__releaseProjectTargets==='function');
    await page.evaluate(()=>window.__releaseProjectTargets());
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='project.units'));
    check(await page.evaluate(()=>{
      const loads=window.__nativeCalls.filter(call=>call.method==='project.targets');
      const units=window.__nativeCalls.find(call=>call.method==='project.units');
      return loads.length===1&&units.payload.targetId==='project-sys'&&units.payload.appTargetId==='project-app';
    }),'Project startup loads targets once to discover business units');
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>
      ['project.commands','schema.objects','snippet.list'].includes(call.method))),
      'Idle project leaves menus, DB Object and snippets unloaded');
    const workbenchAssets=await codeAssets();
    check(!['editor','ProfilerTool','TemplateStudio','TableTool','AdvanceNote'].some(name=>loadedModule(workbenchAssets,name)),
      'Idle project leaves Monaco and optional tools unloaded');
    await page.getByRole('button',{name:'DB',exact:true}).click();
    await page.locator('.db-row').getByTitle('dbo.DanhMuc',{exact:true}).waitFor();
    check(await page.evaluate(()=>{
      const requests=window.__nativeCalls.filter(call=>call.method==='schema.objects');
      return requests.length===1&&requests[0].payload.targetId==='project-app'
        &&!window.__nativeCalls.some(call=>call.method==='project.commands');
    }),'DB loads App directly on first use without loading Web or Mobile');
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.waitForFunction(()=>window.__releaseWebMenu);
    await page.evaluate(()=>window.__releaseWebMenu());
    await page.getByRole('button',{name:'Nhân viên',exact:true}).waitFor();
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='project.commands'&&call.payload.kind==='mobile')),
      'Loading Web leaves Mobile unloaded');
    await page.getByRole('tab',{name:'Mobile',exact:true}).click();
    await page.waitForFunction(()=>window.__releaseMobileMenu);
    await page.evaluate(()=>window.__releaseMobileMenu());
    await page.getByRole('button',{name:'Mobile bán hàng',exact:true}).waitFor();
    await page.getByRole('button',{name:'SQL mới',exact:true}).click();
    await page.locator('.monaco-editor').first().waitFor();
    check(loadedModule(await codeAssets(),'editor'),'The first file tab loads Monaco');
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='project.targets').length===1),
      'DB, menus and editor reuse the same project targets');
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--cold-table-menu-regression')){
    await page.evaluate(()=>{window.__holdProjectTargets=true;window.__holdWebMenu=true;window.__holdTableCatalog=true;});
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.getByRole('dialog',{name:'Dự án của bạn'}).waitFor({state:'detached'});
    await page.getByText('Đã kết nối .NET',{exact:true}).waitFor();
    await page.keyboard.press('Control+Shift+t');
    await page.waitForFunction(()=>window.__releaseProjectTargets);
    const tablePanel=page.locator('.table-inspection:visible');
    await tablePanel.getByRole('combobox',{name:'FROM',exact:true}).fill('[hr].[NhanVien]');
    await tablePanel.getByRole('combobox',{name:'FROM',exact:true}).press('Enter');
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='table.view'||call.method==='schema.objects')),
      'Table request waits for the App target without opening the database sidebar');
    await page.evaluate(()=>window.__releaseProjectTargets());
    await page.waitForFunction(()=>window.__releaseTableCatalog);
    await tablePanel.locator('.data-grid td').first().waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='table.view').map(call=>call.payload)
      .some(payload=>payload.targetId==='project-app'&&payload.schema==='hr'&&payload.table==='NhanVien')),
      'Typed qualified table runs on App before the full table catalog responds');
    check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='project.commands')),
      'Table inspection leaves Web and Mobile menus unloaded');
    await page.evaluate(()=>window.__releaseTableCatalog());
    await page.getByRole('button',{name:'Chức năng',exact:true}).click();
    await page.waitForFunction(()=>window.__releaseWebMenu);
    await page.evaluate(()=>window.__releaseWebMenu());
    await page.getByRole('button',{name:'Nhân viên',exact:true}).waitFor();
    await page.locator('.menu-kind-tabs').getByRole('tab',{name:'Mobile',exact:true}).click();
    await page.getByRole('button',{name:'Mobile bán hàng',exact:true}).waitFor();
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='project.commands').length===2),
      'Web and Mobile are each loaded once and remain available');
    check(await page.evaluate(()=>{
      const [read,...duplicate]=window.__nativeCalls.filter(call=>call.method==='table.view');
      return read?.payload.targetId==='project-app'&&read.payload.schema==='hr'&&read.payload.table==='NhanVien'&&
        duplicate.length===0&&!window.__nativeCalls.some(call=>call.method==='table.names'&&!call.payload.query);
    }), 'Full catalog completion does not repeat the qualified read or request unfiltered quick names');
    await tablePanel.screenshot({path:out+'/cold-table-loaded.png',animations:'disabled'});
    check(errors.length===0,'No uncaught browser errors');
  } else if(process.argv.includes('--project-target-regression')){
    await page.evaluate(()=>window.__holdProjectTargets=true);
    await page.locator('.project-row').filter({hasText:'Dự án thử UI'}).click();
    await page.getByRole('dialog',{name:'Dự án của bạn'}).waitFor({state:'detached'});
    await page.getByRole('button',{name:'SQL mới',exact:true}).click();
    await page.waitForFunction(()=>window.__releaseProjectTargets);
    await page.getByRole('button',{name:'Chạy SQL',exact:true}).click();
    await page.getByText('Đang chờ kết nối SQL App…',{exact:true}).waitFor();
    check(await page.getByRole('dialog').count()===0 &&
      await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='sql.execute')),
      'Project appears before SQL App is ready and Run waits without showing a login dialog');
    await page.screenshot({path:out+'/project-wait-for-app.png',animations:'disabled'});
    await page.evaluate(()=>window.__releaseProjectTargets());
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='sql.execute'&&call.payload.targetId==='project-app'));
    check(true,'The queued SQL runs on the App target');
    await page.keyboard.press('Control+o');
    const keptTab=page.getByRole('tab',{name:'fixture.xml',exact:true});
    await keptTab.waitFor();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='project.history.record'));
    await page.getByRole('button',{name:'Lịch sử',exact:true}).click();
    const historyHeader=page.locator('.history-group > summary').filter({hasText:'Dự án thử UI'});
    const recordCount=await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='project.history.record').length);
    await historyHeader.click({button:'right'});
    await page.getByRole('menuitem',{name:'Close project',exact:true}).click();
    await historyHeader.waitFor({state:'detached'});
    check(await keptTab.isVisible() && await page.evaluate(()=>window.__nativeCalls.some(call=>
      call.method==='project.history.clear'&&call.payload.id==='fixture')), 'Close project clears only the current project history');
    await page.getByRole('tab',{name:/Untitled-.*\.sql/}).click();
    await keptTab.click();
    await page.waitForFunction(count=>window.__nativeCalls.filter(call=>call.method==='project.history.record').length>count,recordCount);
    await historyHeader.click({button:'right'});
    await page.getByRole('menuitem',{name:'Close all projects',exact:true}).click();
    await historyHeader.waitFor({state:'detached'});
    check(await keptTab.isVisible() && await page.evaluate(()=>window.__nativeCalls.some(call=>
      call.method==='project.history.clear'&&!call.payload.id)), 'Close all projects clears history and keeps editor tabs open');
    await page.getByRole('button',{name:'Đóng cửa sổ',exact:true}).click();
    await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='window.close'));
    check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='recovery.save').at(-1)?.payload.documents.length===0),
      'Closing the window clears session recovery');
  } else if(process.argv.includes('--table-regression')){
    await testTableRefreshAndNotice();
    check(errors.length===0,'No uncaught browser errors');
  } else {
  check((await page.locator('.project-row').first().textContent()).includes('Dự án lịch sử'),'Project picker sorts by last access');
  await page.keyboard.press('Control+Shift+n');
  await page.waitForFunction(()=>window.__nativeCalls.filter(call=>call.method==='window.new').length===1);
  await page.getByRole('button',{name:'Xóa profile Dự án thử UI',exact:true}).click();
  await page.getByRole('button',{name:'Xóa profile',exact:true}).waitFor();
  await page.getByRole('button',{name:'Hủy',exact:true}).click();
  await page.getByRole('button',{name:'Đóng',exact:true}).click();await page.locator('[data-ready=true]').waitFor();
  await page.keyboard.press('Control+Shift+n');
  await page.waitForFunction(()=>window.__nativeCalls.filter(call=>call.method==='window.new').length===2);
  check(true,'New-window shortcut reaches the native bridge from both the picker and the workbench');
  await page.getByRole('button',{name:'SQL mới',exact:true}).click();
  await page.getByRole('button',{name:'Kết nối SQL',exact:true}).click();
  await page.getByRole('textbox',{name:'Server',exact:true}).fill('.');
  await page.getByRole('textbox',{name:'Database',exact:true}).fill('Fixture_App');
  await page.getByRole('button',{name:'Kết nối',exact:true}).click();
  await page.locator('dialog').waitFor({state:'detached'});
  check((await page.getByRole('button',{name:'Database của tab',exact:true}).textContent()).includes('Fixture_App'),'Connection assigned to active tab');
  await page.locator('.monaco-editor').first().click({position:{x:170,y:35}});await page.keyboard.insertText("SELECT N'Tiếng Việt';");
  await page.keyboard.press('Control+s');await page.waitForTimeout(100);
  check(await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='document.save'&&c.payload.text.includes('Tiếng Việt'))),'Ctrl+S sends current Unicode buffer to native boundary');
  await page.getByRole('button',{name:'Chia editor',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.code-editor').length===2);
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.code-editor')).every(e=>e.textContent.replace(/\s+/g,' ').includes('Tiếng Việt')));
  check((await page.locator('.code-editor').allTextContents()).every(t=>t.replace(/\s+/g,' ').includes('Tiếng Việt')),'Split panes show shared text');
  const completionCount=await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='sql.complete').length);
  await page.getByRole('button',{name:'Chia editor',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.code-editor').length===1);await page.locator('.monaco-editor').first().click({position:{x:160,y:35}});await page.keyboard.press('Control+Space');await page.waitForFunction(n=>window.__nativeCalls.filter(c=>c.method==='sql.complete').length>n,completionCount);check(await page.evaluate(()=>Boolean(window.__nativeCalls.filter(c=>c.method==='sql.complete').at(-1)?.payload.targetId)),'Closing split preserves completion target and active editor');await page.getByRole('button',{name:'Chia editor',exact:true}).click();
  await page.getByRole('button',{name:'Chạy F5',exact:true}).click();await page.locator('.data-grid tbody tr').first().waitFor();
  check(await page.getByRole('status',{name:'Thời gian chạy query'}).textContent()==='Thời gian · 12 ms',
    'Query result toolbar keeps the final execution time');
  const resultPicker=page.getByRole('group',{name:'Bảng kết quả'});
  await resultPicker.getByRole('button',{name:'Kết quả 2 · 1 dòng',exact:true}).click();
  check((await page.locator('.data-grid').textContent()).includes('Dòng bảng hai'),'Second SQL table opens with one click');
  await resultPicker.getByRole('button',{name:'Kết quả 1 · 5000 dòng',exact:true}).click();
  check(await resultPicker.getByRole('button',{pressed:true}).count()===1,'Result picker marks the selected table');
  check(await page.locator('.data-grid tbody tr').count()<100,'5000 SQL rows render through bounded virtual grid');
  await page.locator('.data-grid').evaluate(el=>{el.scrollTop=100000;});await page.waitForTimeout(100);
  check(await page.locator('.data-grid').evaluate(el=>Math.abs(el.querySelector('thead').getBoundingClientRect().top-el.getBoundingClientRect().top)<3),
    'Grid header stays pinned after scrolling');
  check((await page.locator('.data-grid').textContent()).includes('Tiếng Việt 3'),'Virtual grid updates visible rows on scroll');
  await page.screenshot({path:out+'/desktop-code-light.png'});
  await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
  await page.getByRole('radio',{name:'Tối',exact:true}).click();
  await page.getByLabel('Màu nhấn',{exact:true}).fill('#ad82ee');
  await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='Dark');
  check(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--primary')==='#ad82ee' &&
    document.documentElement.style.getPropertyValue('--accent')==='#ad82ee' &&
    window.__nativeCalls.some(call=>call.method==='settings.save'&&call.payload.settings.accentColor==='#ad82ee')),
    'Accent color applies and persists in workspace settings');
  check(true,'Theme setting updates workbench and Monaco');await page.screenshot({path:out+'/desktop-code-dark.png'});
  await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
  await page.getByRole('button',{name:'Phím tắt',exact:true}).click();
  check(await page.getByRole('heading',{name:'File & cửa sổ',exact:true}).isVisible() &&
    await page.getByRole('heading',{name:'SQL & dữ liệu',exact:true}).isVisible(),
    'Shortcut settings use a dedicated tab grouped by function');
  await page.getByRole('searchbox',{name:'Tìm phím tắt',exact:true}).fill('Generate Update');
  check(await page.getByText('Generate Update',{exact:true}).isVisible(),'Shortcut settings can filter commands');
  await page.getByRole('button',{name:'Hủy',exact:true}).click();
  await page.keyboard.press('Control+Shift+p');
  check(await page.getByRole('textbox',{name:'Tìm lệnh hoặc file'}).evaluate(element=>element===document.activeElement),
    'Ctrl+Shift+P focuses command search immediately');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Shift+4');
  await page.getByRole('tabpanel',{name:'Generate Update'}).waitFor();
  check(true,'Ctrl+Shift+4 opens Generate Update when Shift+4 reports a symbol');
  await page.getByRole('button',{name:'Đóng Generate Update',exact:true}).click();
  await page.keyboard.press('Control+n');
  await page.getByRole('button',{name:'Kết nối SQL',exact:true}).click();await page.getByRole('textbox',{name:'Database',exact:true}).fill('Fixture_Sys');await page.getByRole('button',{name:'Kết nối',exact:true}).click();await page.locator('dialog').waitFor({state:'detached'});
  await page.getByRole('tab').first().click();check((await page.getByRole('button',{name:'Database của tab',exact:true}).textContent()).includes('Fixture_App'),'Old tab keeps App target after new connection');
  await page.getByRole('tab').last().click();check((await page.getByRole('button',{name:'Database của tab',exact:true}).textContent()).includes('Fixture_Sys'),'New tab keeps Sys target');await page.getByRole('tab').first().click();
  await page.getByRole('button',{name:'Cài đặt',exact:true}).click();await page.getByRole('radio',{name:'Tương phản cao',exact:true}).click();await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='High Contrast');await page.setViewportSize({width:1920,height:1080});await page.screenshot({path:out+'/desktop-code-high-contrast-1920.png'});check(true,'High Contrast is available at 1920px');
  await page.getByRole('button',{name:'Cài đặt',exact:true}).click();await page.getByRole('radio',{name:'Tối',exact:true}).click();await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();await page.setViewportSize({width:1440,height:1000});
  for(const title of ['Snippets','XML: Outline / XPath','Dịch văn bản','Beautify SQL','Danh mục']){
    await page.keyboard.press('Control+Shift+p');await page.getByRole('textbox',{name:'Tìm lệnh hoặc file'}).fill(title);await page.getByRole('dialog').getByRole('button',{name:title,exact:true}).click();await page.locator('dialog[open]').waitFor();check(await page.locator('dialog[open]').isVisible(),'Tool opens: '+title);if(title==='Danh mục'){await page.getByRole('textbox',{name:'Tên bảng',exact:true}).fill('catalog_fixture');await page.getByRole('button',{name:'Mở bảng',exact:true}).click();await page.getByRole('button',{name:'Dữ liệu',exact:true}).click();await page.getByRole('button',{name:'Chọn dòng 1',exact:true}).click();await page.getByRole('button',{name:'Sao chép dòng chọn',exact:true}).click();await page.getByRole('button',{name:'Dán nhiều dòng',exact:true}).click();await page.getByRole('textbox',{name:'Dòng 1 label',exact:true}).waitFor();check(await page.getByRole('textbox',{name:'Dòng 1 label',exact:true}).inputValue()===':null','Catalog copy/paste preserves SQL NULL through native clipboard boundary');}await page.getByRole('button',{name:'Đóng',exact:true}).click();
  }

  await testProfiler();

  await page.keyboard.press('F5');await page.waitForTimeout(150);await page.locator('.data-grid').first().evaluate(e=>e.scrollTop=0);await page.waitForTimeout(80);
  const cell=page.locator('.data-grid tbody tr').filter({has:page.locator('td[title="Tiếng Việt 0"]')}).locator('td[title="Tiếng Việt 0"]');
  await cell.click();await page.keyboard.press('Control+c');await page.waitForTimeout(50);
  check(await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='clipboard.write').at(-1)?.payload.text)==='Tiếng Việt 0','Grid copies individual Unicode cell');
  await cell.locator('..').locator('.row-number').click();await page.keyboard.press('Control+c');
  await page.waitForFunction(()=>window.__nativeCalls.filter(c=>c.method==='clipboard.write').at(-1)?.payload.text.includes('0\tTiếng Việt 0'));
  check(true,'Grid copies full row with Ctrl+C');
  await page.locator('.data-grid th').filter({hasText:'Tên'}).click();await page.keyboard.press('Control+c');
  await page.waitForFunction(()=>window.__nativeCalls.filter(c=>c.method==='clipboard.write').at(-1)?.payload.text.includes('Tiếng Việt 4999'));
  check(true,'Grid copies a virtualized column with Ctrl+C');
  await page.getByRole('button',{name:'Chọn dự án',exact:true}).click();
  await page.getByRole('button',{name:'Đồng bộ dự án',exact:true}).click();
  await page.getByRole('textbox',{name:'Tên dự án',exact:true}).fill('Project Fixture');
  await page.getByRole('button',{name:'Tìm ứng dụng'}).click();
  await page.getByRole('button',{name:/Fixture.*Application/}).click();
  await page.getByRole('button').filter({hasText:'Dự án thử UI'}).waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='project.sync'&&c.payload.name==='Project Fixture')),'Project picker syncs and returns to the catalog');
  await page.getByRole('button',{name:'Đóng',exact:true}).click();
  const openTabsBeforeProject=await page.locator('.document-tabs [role="tab"]').count();
  await page.getByRole('button',{name:'Chọn dự án',exact:true}).click();await page.getByRole('button').filter({hasText:'Dự án thử UI'}).click({button:'right'});await page.getByRole('textbox',{name:'Đường dẫn chương trình',exact:true}).waitFor();check(await page.getByRole('textbox',{name:'Đường dẫn chương trình',exact:true}).inputValue().then(v=>v.endsWith('program.exe')),'Project right click opens editable details');await page.getByRole('button',{name:'Danh sách',exact:true}).click();await page.getByRole('button').filter({hasText:'Dự án thử UI'}).click();await page.locator('dialog').waitFor({state:'detached'});await page.waitForTimeout(150);
  check(await page.locator('.document-tabs [role="tab"]').count()===openTabsBeforeProject &&
    await page.getByRole('button',{name:'SQL mới',exact:true}).isVisible(),'Opening a project starts with an empty editor and creates no query tab');
  check(await page.evaluate(()=>!window.__nativeCalls.some(c=>c.method==='project.commands')),'Project selection leaves SYS functions unloaded');
  await page.getByRole('button',{name:'Thao tác dự án',exact:true}).click();
  await page.getByRole('button',{name:'Làm mới web.config',exact:true}).click();
  await page.getByText('Đã lưu lại web.config',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Thao tác dự án',exact:true}).click();
  await page.getByRole('button',{name:'Xóa Structure/App',exact:true}).click();
  const clearDialog=page.getByRole('dialog',{name:'Xóa file trong Structure/App'});
  await clearDialog.getByText(/Xóa 2 file/).waitFor();
  check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='project.structure.clear')),
    'Structure cleanup previews the target before deleting');
  await clearDialog.getByRole('button',{name:'Xóa file',exact:true}).click();
  await page.getByText('Đã xóa 2 file trong Structure/App',{exact:true}).waitFor();
  const workspacePath=page.locator('.workspace-path-action');
  await workspacePath.click();
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='workspace.reveal'&&c.payload.path==='C:\\Fixture'));
  await workspacePath.click({button:'right'});
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='clipboard.write'&&c.payload.text==='C:\\Fixture'));
  check(true,'Project folder path opens on click and copies on right click');
  await page.getByRole('button',{name:'DB',exact:true}).click();
  await page.locator('.db-row').getByTitle('dbo.DanhMuc',{exact:true}).waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='schema.objects'&&c.payload.targetId==='project-app').length===1),
    'Opening DB loads the first page on the current App target');
  const countBefore=await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='schema.objects').length);await page.getByRole('button',{name:'File',exact:true}).click();await page.getByRole('button',{name:'DB',exact:true}).click();await page.waitForTimeout(50);check(await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='schema.objects').length)===countBefore,'Reopening DB retains already loaded objects');
  await page.getByRole('button',{name:'SQL mới',exact:true}).click();
  await page.keyboard.press('Control+Alt+d');await page.waitForTimeout(100);check((await page.getByRole('button',{name:'Database của tab',exact:true}).textContent()).includes('Fixture_Sys'),'Ctrl+Alt+D switches to SYS');check(await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='schema.objects'&&c.payload.targetId==='project-sys')),'Visible DB follows the current database after switching');
  const objectSearch=page.getByRole('textbox',{name:'Tên hoặc nội dung object'});
  await objectSearch.fill('D');await objectSearch.fill('Da');await objectSearch.fill('Danh');
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='schema.objects'&&c.payload.query==='Danh'));
  check(await page.evaluate(()=>!window.__nativeCalls.some(c=>c.method==='schema.objects'&&['D','Da'].includes(c.payload.query))),'Live DB search debounces intermediate text');
  const openedBefore=await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='document.open').length);
  await page.getByRole('button',{name:'Chức năng',exact:true}).click();
  await page.getByRole('button',{name:'Nhân viên',exact:true}).waitFor();
  const menuOrder=await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='project.commands').map(c=>c.payload.kind));
  check(menuOrder[0]==='web','Web menu takes priority over optional Mobile discovery');
  await page.locator('.menu-kind-tabs').getByRole('tab',{name:'Mobile',exact:true}).click();
  await page.getByRole('button',{name:'Mobile bán hàng',exact:true}).waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='project.commands'&&c.payload.kind==='mobile')),
    'Mobile tab uses the available SYS dvcommand tree');
  await page.locator('.menu-kind-tabs').getByRole('tab',{name:'Web',exact:true}).click();
  check(await page.locator('.function-separator').count()===1,'Dash function renders as horizontal separator');
  const functionRow=page.getByRole('button',{name:'Nhân viên',exact:true});
  check(await page.getByRole('button',{name:'menu-parent',exact:true}).count()===1,
    'Parent Web menu IDs also offer editing');
  await functionRow.click();
  check(await functionRow.getAttribute('aria-current')==='page' &&
    await page.evaluate(before=>window.__nativeCalls.filter(c=>c.method==='document.open').length===before,openedBefore),
    'Single click selects the ERP function');
  await functionRow.dblclick();
  const fileTree=page.locator('.project-file-tree');
  const dirPath='C:\\Fixture\\App_Data\\Controllers\\Dir';
  const gridPath='C:\\Fixture\\App_Data\\Controllers\\Grid';
  const dirFile=fileTree.getByTitle(dirPath+'\\nhanvien.xml',{exact:true});
  const gridFile=fileTree.getByTitle(gridPath+'\\nhanvien.xml',{exact:true});
  await dirFile.waitFor();await gridFile.waitFor();
  check(await page.getByRole('button',{name:'File',exact:true}).getAttribute('aria-selected')==='true' &&
    await page.evaluate(before=>window.__nativeCalls.filter(c=>c.method==='document.open').length===before,openedBefore),
    'Double click opens the ERP controller tree without opening Main');
  const mainFile=fileTree.getByTitle('C:\\Fixture\\Main\\nhanvien.aspx',{exact:true});
  await mainFile.click();
  await page.getByRole('tab',{name:'nhanvien.aspx',exact:true}).waitFor();
  check(await mainFile.getAttribute('aria-current')==='page',
    'Opening Main from File selects the source');
  await page.getByRole('button',{name:'Chức năng',exact:true}).click();
  const opensBeforeBrowse=await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='document.open').length);
  await page.getByRole('button',{name:'Nhân viên',exact:true}).dblclick();
  check(await page.getByRole('button',{name:'File',exact:true}).getAttribute('aria-selected')==='true' &&
    await mainFile.getAttribute('aria-current')===null &&
    await page.evaluate(before=>window.__nativeCalls.filter(c=>c.method==='document.open').length===before,opensBeforeBrowse),
    'Function name switches to File without pointing at Main or opening another document');
  await page.getByRole('button',{name:'Chức năng',exact:true}).click();
  const functionRowAgain=page.getByRole('button',{name:'Nhân viên',exact:true});
  await functionRowAgain.focus();await functionRowAgain.press('F12');
  await page.getByRole('tab',{name:'menu1-menu.sql',exact:true}).waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='project.menu.insertScript'&&c.payload.wmenuId==='menu1')),
    'F12 generates INSERT scripts for wcommand and command');
  await functionRowAgain.click({button:'right'});
  check(await page.getByRole('button',{name:/Tạo script INSERT menu/}).isVisible(),'ERP menu context menu exposes the INSERT script action');
  await page.keyboard.press('Escape');
  await testMenuEditor(functionRowAgain);
  const workspaceResize=page.getByRole('separator',{name:'Đổi chiều rộng Không gian dự án'});
  const sidebar=page.locator('#project-sidebar');
  const initialWidth=(await sidebar.boundingBox()).width;
  const grip=await workspaceResize.boundingBox();
  await page.mouse.move(grip.x+3,grip.y+80);
  await page.mouse.down();
  await page.mouse.move(grip.x+83,grip.y+80,{steps:4});
  await page.mouse.up();
  await page.waitForFunction(width=>document.querySelector('#project-sidebar').getBoundingClientRect().width>=width+70,initialWidth);
  await workspaceResize.press('ArrowLeft');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='settings.save'&&call.payload.settings.explorerWidth));
  check(true,'Workspace width supports pointer, keyboard and saved settings');
  await page.getByRole('button',{name:'Cài đặt',exact:true}).click();
  await page.getByRole('button',{name:'Trình soạn thảo',exact:true}).click();
  await page.getByRole('button',{name:'Cỡ chữ Không gian dự án',exact:true}).click();
  await page.getByRole('option',{name:'14 px',exact:true}).click();
  await page.getByRole('button',{name:'Cỡ chữ editor',exact:true}).click();
  await page.getByRole('option',{name:'18 px',exact:true}).click();
  await page.getByRole('button',{name:'Lưu thay đổi',exact:true}).click();
  await page.locator('dialog[open]').waitFor({state:'detached'});
  check(await dirFile.evaluate(row=>getComputedStyle(row).fontSize==='14px'),
    'Workspace font size applies to the file tree');
  check(await fileTree.getByRole('button',{name:'App_Data',exact:true}).getAttribute('aria-expanded')==='true' &&
    await fileTree.getByRole('button',{name:'Controllers',exact:true}).getAttribute('aria-expanded')==='true',
    'ERP function reveals actual App_Data and Controllers ancestors');
  check(await page.evaluate(before=>window.__nativeCalls.filter(c=>c.method==='document.open').length===before+1,openedBefore),
    'Browsing controllers opens only the Main file explicitly selected in File');
  const diagnosticPath=dirPath.replace(/\\Dir$/,'\\Filter')+'\\nhanvien.xml';
  const diagnosticFile=fileTree.getByTitle(diagnosticPath,{exact:true});
  await diagnosticFile.waitFor();
  await page.waitForFunction(path=>[...document.querySelectorAll('button[title]')]
    .some(button=>button.title===path&&button.getAttribute('aria-invalid')==='true'),diagnosticPath);
  check(await diagnosticFile.getAttribute('data-diagnostic')==='error',
    'Controller scan marks only the file with an undeclared entity in red');
  await diagnosticFile.click();
  const diagnosticBanner=page.locator('.editor-diagnostic-banner').filter({hasText:'MissingEntity'});
  await diagnosticBanner.waitFor();
  check((await diagnosticBanner.textContent()).includes('Dòng 2, cột 3')&&
    (await diagnosticBanner.textContent()).includes(diagnosticPath),
    'Opening an invalid controller shows a persistent banner with entity, position, and path');
  await page.locator('.editor-group.focused .monaco-editor').click({position:{x:160,y:48}});
  await page.keyboard.press('Control+Home');
  await page.keyboard.insertText('<!DOCTYPE root [<!ENTITY MissingEntity "đã khai báo">]>\r\n');
  await page.waitForFunction(path=>window.__nativeCalls.some(call=>call.method==='xml.diagnostics'&&
    call.payload.path===path&&call.payload.text.includes('<!ENTITY MissingEntity ')),diagnosticPath);
  await diagnosticBanner.waitFor({state:'detached'});
  await page.waitForFunction(path=>[...document.querySelectorAll('button[title]')]
    .some(button=>button.title===path&&!button.hasAttribute('aria-invalid')),diagnosticPath);
  check(true,'Correct declaration clears the editor banner and red file state after realtime validation');
  check(await fileTree.getByTitle(dirPath+'\\bophan.xml',{exact:true}).count()===0,
    'The controller tree excludes files from other controllers in the same directory');
  check(await fileTree.locator('.category-heading').allTextContents().then(names=>
    ['Main','Dir','Filter','Grid','Report','Templates'].every(name=>names.includes(name))),
    'Real folder tree keeps the colored categories');
  check(await fileTree.locator('.category-heading').first().evaluate(element => getComputedStyle(element).borderTopWidth==='2px'),
    'The category color stripe sits above the folder heading');
  await page.getByRole('button',{name:'Kết quả',exact:true}).click();
  await dirFile.click();
  await page.waitForFunction(()=>document.querySelector('#results-panel')?.classList.contains('collapsed'));
  await page.getByRole('button',{name:'Kết quả',exact:true}).click();
  await page.waitForFunction(()=>!document.querySelector('#results-panel')?.classList.contains('collapsed'));
  await gridFile.click();
  await page.waitForFunction(()=>document.querySelector('#results-panel')?.classList.contains('collapsed'));
  check(true,'Opening or selecting an XML file temporarily collapses the bottom panel');
  check(await page.locator('.monaco-editor .view-lines').first().evaluate(lines=>getComputedStyle(lines).fontSize==='18px'),
    'Editor font size applies to Monaco');
  await sidebar.screenshot({path:out+'/workspace-tree-design.png'});
  check(await page.locator('.document-tabs .document-tab.active').evaluate(element => {
    const style = getComputedStyle(element);
    return style.borderBottomWidth === '2px' && style.borderTopWidth === '0px';
  }), 'The active editor tab keeps its color stripe below the label');
  await page.getByRole('tab',{name:'nhanvien.xml — Dir',exact:true}).waitFor();
  await page.getByRole('tab',{name:'nhanvien.xml — Grid',exact:true}).waitFor();
  check(true,'Same-name file tabs still show their distinct folders');
  await page.getByRole('button',{name:'Xem trước Grid / Dir',exact:true}).click();
  const previewDialog=page.getByRole('dialog',{name:'Xem trước Grid'});
  await previewDialog.getByRole('heading',{name:'Cập nhật thông tin lương nhân viên'}).waitFor();
  check(await page.locator('dialog[open]').count()===1, 'Grid preview opens one dialog');
  check(await previewDialog.getByRole('columnheader').allTextContents().then(headers=>headers.filter(Boolean).join('|')==='Mã nhân viên|Họ và tên|Bộ phận') &&
    await previewDialog.getByRole('columnheader',{name:'Mã nhân viên'}).evaluate(cell=>Math.abs(cell.getBoundingClientRect().width-110)<2),
    'Grid preview renders ordered XML columns at their configured widths');
  await page.screenshot({path:out+'/grid-preview.png'});
  await previewDialog.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.evaluate(()=>{window.__previewDir=true;});
  await page.getByRole('button',{name:'Xem trước Grid / Dir',exact:true}).click();
  const dirDialog=page.getByRole('dialog',{name:'Xem trước Dir',exact:true});
  await dirDialog.getByRole('heading',{name:'Khai báo nhân viên'}).waitFor();
  check(await dirDialog.getByText('Năm',{exact:true}).isVisible() &&
    await dirDialog.getByRole('textbox',{name:'Năm',exact:true}).evaluate(input=>input.closest('.dir-preview-field').style.gridColumn==='2 / span 2') &&
    await dirDialog.getByRole('textbox',{name:'Mã nhân viên',exact:true}).evaluate(input=>input.closest('.dir-preview-field').style.gridColumn==='4 / span 1'),
    'Dir preview shows labels and keeps field spans and positions');
  const dirTabs=dirDialog.getByRole('tablist',{name:'Nhóm Dir'});
  check((await dirTabs.getByRole('tab').allTextContents()).join('|')==='Chi tiết|Phụ cấp',
    'Dir categories follow view order');
  await dirTabs.getByRole('tab',{name:'Chi tiết'}).click();
  check(await dirDialog.getByText('1 - Theo thời gian',{exact:true}).isVisible() &&
    await dirDialog.getByRole('textbox',{name:'Năm',exact:true}).isVisible() &&
    await dirDialog.getByRole('table',{name:'Bảng lương'}).getByRole('columnheader',{name:'Mức lương'}).isVisible(),
    'Dir preview shows only the active category fields and detail Grid');
  await dirTabs.getByRole('tab',{name:'Chi tiết'}).press('ArrowRight');
  check(await dirDialog.getByRole('textbox',{name:'Mức phụ cấp'}).isVisible() &&
    await dirDialog.getByRole('textbox',{name:'Năm',exact:true}).isVisible() &&
    !await dirDialog.getByRole('table',{name:'Bảng lương'}).count(),
    'Keyboard switches Dir categories without retaining the previous Grid');
  await dirDialog.getByRole('button',{name:'Đóng',exact:true}).click();
  const colored=()=>page.evaluate(()=>{
    const lines=[...document.querySelectorAll('.editor-group.focused .view-line')];
    const color=(line,token)=>[...line.querySelectorAll('span[class^="mtk"]')]
      .find(span=>span.textContent.trim()===token)?.className;
    return ['42','43'].every(value=>{
      const line=lines.find(element=>element.textContent.includes(value));
      return line && color(line,'SELECT') && color(line,'SELECT')!==color(line,value);
    });
  });
  await page.waitForFunction(()=>[...document.querySelectorAll('.editor-group.focused .view-line span[class^="mtk"]')]
    .filter(span=>span.textContent.trim()==='SELECT').length>=2);
  check(await colored(),'SQL keywords and numbers are colored in XML CDATA and inline queries');
  check(await page.locator('.editor-group.focused .view-line').evaluateAll(lines => lines.some(line =>
    [...line.querySelectorAll('span')].some(span => span.textContent === '<![CDATA[' && /rgb\(99, 217, 144\)/.test(getComputedStyle(span).color)))),
    'CDATA opening delimiter is highlighted in green');
  const xmlEditor=page.locator('.editor-group.focused .monaco-editor').first();
  await xmlEditor.click({position:{x:125,y:25}});
  await page.keyboard.press('Control+Home');
  for(let i=0;i<3;i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Home');
  for(let i=0;i<'<command><text><![CDATA[SELECT '.length;i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.type('@@');
  const partitionSuggestion=xmlEditor.locator('.suggest-widget .monaco-list-row').filter({hasText:'@@prime$partition$current'});
  await partitionSuggestion.waitFor();
  await page.keyboard.type('prime$partition$c');
  await xmlEditor.locator('.suggest-widget .monaco-list-row.focused').filter({hasText:'@@prime$partition$current'}).waitFor();
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>document.querySelector('.editor-group.focused .view-lines')?.textContent.includes('@@prime$partition$current'));
  check(await xmlEditor.locator('.view-lines').textContent().then(text=>text.includes('@@prime$partition$current')),
    'Embedded XML SQL suggests and inserts FAST session variables with dollar signs');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.getByRole('button',{name:/^Vấn đề/}).click();
  await page.getByText(/Cảnh báo · Field 'missing'/).waitFor();
  check(true,'ERP XML warnings are listed with their severity');
  await page.getByRole('button',{name:'Kết quả',exact:true}).click();
  await page.keyboard.press('Control+g');
  await page.getByRole('dialog',{name:'Đi đến phần trong file'}).getByRole('button',{name:'toolbar',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.statusbar')?.textContent.includes('Dòng 3'));
  check(true,'Ctrl+G jumps to an XML section in the current buffer');
  await dirFile.focus();await page.keyboard.press('Control+c');
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='clipboard.write'&&c.payload.text==='nhanvien.xml'));
  await dirFile.click({button:'right'});
  const fileMenu=page.getByRole('menu',{name:'Thao tác file và thư mục'});
  await fileMenu.getByRole('menuitem',{name:'Mở thư mục chứa file',exact:true}).click();
  await page.waitForFunction(path=>window.__nativeCalls.some(c=>c.method==='workspace.reveal'&&c.payload.path===path),dirPath+'\\nhanvien.xml');
  await dirFile.click({button:'right'});await fileMenu.getByRole('menuitem',{name:'Nhân bản file',exact:true}).click();
  await page.getByRole('tab',{name:'nhanvien_copy.xml',exact:true}).waitFor();
  await fileTree.getByTitle(dirPath+'\\nhanvien_copy.xml',{exact:true}).waitFor();
  check(true,'Duplicate appears in the real directory and opens in a tab');
  await page.getByRole('tab',{name:'nhanvien.xml — Dir',exact:true}).click();
  await page.locator('.editor-group .monaco-editor').first().click({position:{x:125,y:25}});
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('<!-- giữ nội dung chưa lưu -->');
  await dirFile.press('F2');
  const renameFile=page.getByRole('dialog',{name:'Đổi tên file'});
  await renameFile.getByRole('textbox',{name:'Tên mới'}).fill('nhanvien-doi.xml');
  await renameFile.getByRole('button',{name:'Đổi tên',exact:true}).click();
  await page.getByRole('tab',{name:'nhanvien-doi.xml',exact:true}).waitFor();
  await fileTree.getByTitle(dirPath+'\\nhanvien-doi.xml',{exact:true}).waitFor();
  check(!(await dirFile.count()),'F2 renames the file and updates the open tab and tree');
  const dirFolder=fileTree.getByTitle(dirPath,{exact:true});
  await dirFolder.click({button:'right'});
  await fileMenu.getByRole('menuitem',{name:/Đổi tên/}).click();
  const renameFolder=page.getByRole('dialog',{name:'Đổi tên thư mục'});
  await renameFolder.getByRole('textbox',{name:'Tên mới'}).fill('DirERP');
  await page.screenshot({path:out+'/erp-rename.png'});
  await renameFolder.getByRole('button',{name:'Đổi tên',exact:true}).click();
  const renamedPath='C:\\Fixture\\App_Data\\Controllers\\DirERP\\nhanvien-doi.xml';
  await fileTree.getByTitle(renamedPath,{exact:true}).waitFor();
  check(await page.getByRole('tab',{name:'nhanvien-doi.xml',exact:true}).getAttribute('title')===renamedPath &&
    await page.getByRole('tab',{name:'nhanvien_copy.xml',exact:true}).getAttribute('title')==='C:\\Fixture\\App_Data\\Controllers\\DirERP\\nhanvien_copy.xml',
    'Folder rename updates all open descendant tab paths');
  await page.keyboard.press('Control+s');
  await page.waitForFunction(path=>window.__nativeCalls.some(c=>c.method==='document.save'&&c.payload.path===path&&c.payload.text.includes('giữ nội dung chưa lưu')),renamedPath);
  check(true,'Unsaved editor content saves to the renamed descendant path');
  await page.screenshot({path:out+'/erp-folder-tree.png'});
  await page.getByRole('button',{name:'Ẩn không gian dự án',exact:true}).click();
  check(!(await page.locator('.sidebar').isVisible()),'Project sidebar can be hidden');
  await page.getByRole('button',{name:'File dự án',exact:true}).click();
  await page.locator('.project-file-tree').getByRole('button',{name:'App_Data',exact:true}).waitFor();
  await page.getByRole('button',{name:'Chức năng',exact:true}).click();
  await page.getByRole('button',{name:'Bộ phận',exact:true}).click();
  await fileTree.getByTitle(dirPath+'\\bophan.xml',{exact:true}).waitFor();
  const employeeGroup=page.locator('.controller-group-title').filter({hasText:'nhanvien'});
  const departmentGroup=page.locator('.controller-group-title').filter({hasText:'bophan'});
  check(await fileTree.getByTitle(renamedPath,{exact:true}).count()===0 &&
    await employeeGroup.getAttribute('aria-expanded')==='false' &&
    await departmentGroup.getAttribute('aria-expanded')==='true' &&
    await page.getByRole('tab',{name:'nhanvien-doi.xml',exact:true}).count()===1,
    'Opening another controller retains the collapsed group and open editor tabs');
  await employeeGroup.click();
  await fileTree.getByTitle(renamedPath,{exact:true}).waitFor();
  check(await departmentGroup.getAttribute('aria-expanded')==='false','Reopening a group collapses the other controller');
  await departmentGroup.click();
  await page.getByRole('button',{name:'Đóng controller nhanvien',exact:true}).click();
  check(await employeeGroup.count()===0 && await page.getByRole('tab',{name:'nhanvien-doi.xml',exact:true}).count()===1,
    'Closing a controller removes its group and preserves its editor tabs');
  await page.screenshot({path:out+'/erp-controller-groups.png'});
  await page.getByRole('button',{name:'Chức năng',exact:true}).click();
  await page.getByRole('button',{name:'Thông tin nhân viên',exact:true}).click();
  const functionTabs=sidebar.getByRole('button',{name:'Tab chức năng',exact:true});
  await functionTabs.click();
  const passport=sidebar.getByRole('button',{name:'Hộ chiếu, thị thực',exact:true});
  await passport.click();
  await fileTree.getByTitle(dirPath+'\\hrPIPassportVisa.xml',{exact:true}).waitFor();
  check(await passport.getAttribute('aria-current')==='true' &&
    await page.evaluate(()=>window.__nativeCalls.some(c=>c.method==='project.employeeTabs'&&c.payload.targetId==='project-sys')),
    'Employee tabs load from the project SYS connection and switch the file tree by sysid');
  await sidebar.getByRole('button',{name:'Thông tin chung',exact:true}).click();
  await fileTree.getByTitle(dirPath+'\\hrPIGeneralInformation.xml',{exact:true}).waitFor();
  await departmentGroup.click();
  check(await functionTabs.count()===0,'Employee tabs hide when a different ERP function is selected');
  await page.keyboard.press('Control+Shift+f');
  await page.getByRole('button',{name:'Phạm vi tìm kiếm',exact:true}).click();
  await page.getByRole('option',{name:'Dir',exact:true}).click();
  await page.getByRole('searchbox',{name:'Nội dung tìm'}).fill('controller');
  await page.locator('#project-sidebar').getByRole('button',{name:'Tìm',exact:true}).click();
  await page.waitForFunction(path=>window.__nativeCalls.some(call=>call.method==='workspace.search'&&call.payload.path===path),dirPath);
  check(true,'Folder search starts at the selected controller directory');
  await page.evaluate(()=>{window.__holdTableCatalog=true;});
  await page.keyboard.press('Control+Shift+t');
  const firstTableTab=page.getByRole('tab',{name:/^Cấu trúc và dữ liệu(?: ·.*)?$/});
  const tablePanel=page.locator('#'+await firstTableTab.getAttribute('aria-controls'));
  await tablePanel.waitFor();
  check(await page.locator('.editor-toolbar .workspace-tools').getByRole('tab',{name:'Cấu trúc và dữ liệu'}).isVisible(),
    'Table tool tab is on the editor toolbar next to the breadcrumb');
  check(!(await page.locator('dialog[open]').count())&&!(await tablePanel.getByLabel('Schema',{exact:true}).count()),'Table inspection opens as a tab with a single table field');
  const tableInput=tablePanel.getByRole('combobox',{name:'FROM',exact:true});
  check(await tableInput.evaluate(input=>input===document.activeElement),'Opening table inspection focuses the table field');
  await page.getByRole('button',{name:'DB',exact:true}).click();
  const databaseTableRow=page.locator('.db-row').filter({hasText:'dbo.DanhMuc'});
  await databaseTableRow.waitFor();
  await databaseTableRow.click();
  await tablePanel.locator('.data-grid td[title="1"]').waitFor();
  check(await tableInput.inputValue()==='DanhMuc',
    'Clicking a DB table loads the table tab without blanking the WebView');
  for(const name of ['SELECT','WHERE']){
    await page.keyboard.press('Tab');
    check(await tablePanel.getByRole('combobox',{name,exact:true}).evaluate(input=>input===document.activeElement),
      'Tab focuses '+name+' in input order');
  }
  await tableInput.fill('danh');
  await tablePanel.getByRole('option',{name:'DanhMuc',exact:true}).waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='table.names'&&call.payload.query==='danh')),
    'Quick table lookup suggests matches while the full catalog is pending');
  await page.evaluate(()=>{window.__holdTableCatalog=false;window.__releaseTableCatalog();});
  await tablePanel.getByRole('option',{name:'DanhMuc_Archive',exact:true}).waitFor();
  await tableInput.fill('DanhMuc');
  check(await tablePanel.getByRole('option').first().textContent()==='DanhMuc','Exact table match ranks above prefix matches');
  await tableInput.press('Enter');
  await tablePanel.locator('.data-grid td[title="1"]').waitFor();
  const firstTableCell=await tablePanel.locator('.data-grid td[title="1"]').boundingBox();
  const lastTableCell=await tablePanel.locator('.data-grid td[title="y"]').boundingBox();
  await page.mouse.move(firstTableCell.x+firstTableCell.width/2,firstTableCell.y+firstTableCell.height/2);
  await page.mouse.down();
  await page.mouse.move(lastTableCell.x+lastTableCell.width/2,lastTableCell.y+lastTableCell.height/2,{steps:8});
  await page.mouse.up();
  await page.keyboard.press('Control+c');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='clipboard.write'&&call.payload.text==='1\tx\r\n2\ty'));
  check(await tablePanel.locator('.grid-copy-menu').count()===0,'Table grid copies a dragged cell range with Ctrl+C');
  await tablePanel.locator('.table-data-grid td[title="1"]').click();
  await page.keyboard.press('ArrowRight');
  check(await tablePanel.locator('.table-data-grid td[title="x"]').evaluate(cell=>getComputedStyle(cell).outlineStyle==='solid'),
    'A single click selects one cell and arrow keys move the active cell');
  await tablePanel.locator('.table-data-grid thead th').filter({hasText:'label'}).click();
  await page.keyboard.press('Control+c');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='clipboard.write'&&call.payload.text==='x\r\ny'));
  check(true,'Table grid selects and copies an entire column like the SQL result grid');
  check(await page.evaluate(()=>window.__nativeCalls.filter(c=>c.method==='table.catalog').length===1 &&
    !window.__nativeCalls.some(c=>c.method==='table.structure'&&c.payload.table==='danh')),
    'Table search reuses one catalog and opens the selected table immediately');
  await tablePanel.getByRole('button',{name:'Trường lọc',exact:true}).click();
  await page.getByRole('option',{name:'code',exact:true}).click();
  await tablePanel.getByRole('button',{name:'Toán tử',exact:true}).click();
  await page.getByRole('option',{name:'LIKE',exact:true}).click();
  await tablePanel.getByRole('textbox',{name:'Giá trị lọc',exact:true}).fill('ab');
  await tablePanel.getByRole('button',{name:'Lọc',exact:true}).click();
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='table.view'&&c.payload.where==="[code] LIKE N'%ab%'"));
  await tablePanel.getByText('Không tìm thấy dữ liệu phù hợp.',{exact:true}).waitFor();
  check(true,'Table filter controls build a contains WHERE condition and show an empty result state');
  await tablePanel.getByRole('button',{name:'Trường lọc',exact:true}).click();
  await page.getByRole('option',{name:'Chọn trường',exact:true}).click();
  await tablePanel.getByRole('combobox',{name:'WHERE',exact:true}).fill('co');
  await tablePanel.getByRole('option',{name:'code',exact:true}).waitFor();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Tab');
  check(await tablePanel.getByRole('combobox',{name:'WHERE',exact:true}).inputValue()==='code',
    'Tab inserts a selected ordinary column without brackets');
  const selectInput=tablePanel.getByRole('combobox',{name:'SELECT',exact:true});
  await selectInput.fill('cou');
  await selectInput.press('Escape');
  await selectInput.press('Control+Space');
  await tablePanel.getByRole('option',{name:'COUNT',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('input[aria-label="SELECT"]')?.selectionStart===6);
  check(await selectInput.inputValue()==='COUNT()','SQL function completion inserts parentheses and places the caret inside');
  await selectInput.fill('COUNT(*) AS total');
  const whereInput=tablePanel.getByRole('combobox',{name:'WHERE',exact:true});
  await whereInput.fill('code IS NOT N');
  await tablePanel.getByRole('option',{name:'IS NOT NULL',exact:true}).click();
  await page.screenshot({path:out+'/table-catalog-sql.png'});
  await tablePanel.getByRole('button',{name:'Chạy',exact:true}).click();
  await page.waitForFunction(()=>window.__nativeCalls.some(c=>c.method==='table.view' &&
    c.payload.select==='COUNT(*) AS total' && c.payload.where==='code IS NOT NULL' && !c.payload.orderBy));
  check(true,'SELECT and WHERE suggestions produce SQL expressions in the query');
  check(await tablePanel.getByRole('button',{name:'Dữ liệu',exact:true}).count()===0 &&
    await tablePanel.getByRole('button',{name:'Cấu trúc',exact:true}).count()===0,
    'Table inspection uses one editable data workspace');
  await selectInput.fill('*');await whereInput.fill('');
  await tablePanel.getByRole('button',{name:'Chạy',exact:true}).click();
  await tablePanel.locator('.data-grid td[title="1"]').waitFor();
  const editableCell=tablePanel.locator('.table-data-grid td[title="x"]');
  await editableCell.dblclick();
  const editableInput=tablePanel.getByRole('textbox',{name:'label dòng 1',exact:true});
  await editableInput.fill('đã sửa');await editableInput.press('Enter');
  check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='table.writeBatch')), 'Enter stages the edit');
  await page.keyboard.press('Control+s');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='table.writeBatch'&&call.payload.rows[0].mode==='update'));
  await tablePanel.locator('.table-data-grid td[title="1"]').dblclick();
  const keyEditor=tablePanel.locator('.table-data-grid input[data-edit-cell="0:0"]');
  await keyEditor.fill('duplicate-fixture');
  await keyEditor.press('Enter');
  await tablePanel.getByRole('button',{name:'Lưu',exact:true}).click();
  await tablePanel.locator('.table-data-grid td[aria-invalid="true"][title="1"]').waitFor();
  check(true,'A duplicate key restores and marks the original cell');
  check(true,'Editable data grid supports direct cell editing');
  await page.getByRole('button',{name:'Tập lệnh',exact:true}).click();
  check(await page.locator('.table-script-menu:popover-open').evaluate(element=>getComputedStyle(element).position==='fixed'),
    'Table action menu opens in the top layer without toolbar clipping');
  await page.getByRole('menuitem',{name:'Thêm key vào SQL Data'}).click();
  await page.getByRole('tab',{name:'Generate Update',exact:true}).waitFor();
  await firstTableTab.click();
  await tablePanel.locator('.table-data-grid td[title="1"]').first().click({button:'right'});
  const tableScriptContextMenu=page.getByRole('menu',{name:'Loại lệnh SQL'});
  await tableScriptContextMenu.waitFor();
  check(await tableScriptContextMenu.locator('[role="menuitem"], [role="menuitemcheckbox"]').count()===5 &&
    await tableScriptContextMenu.getByRole('menuitemcheckbox',{name:/^Đóng băng đến cột /}).isVisible() &&
    await tableScriptContextMenu.getByRole('menuitem',{name:'Thêm key vào SQL Data'}).isVisible() &&
    await tableScriptContextMenu.getByRole('menuitem',{name:'Tạo lệnh tạo bảng',exact:true}).isVisible() &&
    await tableScriptContextMenu.getByRole('menuitem',{name:'Tạo lệnh INSERT cho kết quả hiện tại'}).isVisible() &&
    await tableScriptContextMenu.getByRole('menuitem',{name:'Tạo lệnh xóa bảng',exact:true}).isVisible(),
    'Right click on table data opens the complete SQL script menu');
  await tableScriptContextMenu.getByRole('menuitem',{name:'Tạo lệnh tạo bảng',exact:true}).click();
  await page.getByRole('tab',{name:'DanhMuc-create.sql'}).waitFor();
  await firstTableTab.click();
  await page.getByRole('button',{name:'Tập lệnh',exact:true}).click();
  await page.getByRole('menuitem',{name:'Tạo lệnh xóa bảng',exact:true}).click();
  await page.getByRole('tab',{name:'DanhMuc-drop.sql'}).waitFor();
  check(true,'Table action menu captures SQL Data keys and opens create/drop scripts');
  await firstTableTab.click();
  const queryActions = tablePanel.locator('.table-query-actions');
  check(await queryActions.getByRole('button',{name:'Chạy',exact:true}).isVisible() &&
    await queryActions.getByRole('button',{name:'Lưu',exact:true}).isVisible(),'Save sits alongside Run');
  await page.getByRole('button',{name:'Tập lệnh',exact:true}).click();
  await page.getByRole('menuitem',{name:'Tạo lệnh INSERT cho kết quả hiện tại'}).click();
  await page.getByRole('tab',{name:'DanhMuc-insert.sql'}).waitFor();
  check(await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='table.insertScript' &&
    call.payload.scope && call.payload.snapshotId==='fixture-preview')), 'INSERT exports the current scoped snapshot');
  await page.keyboard.press('Control+Shift+t');
  const secondTableTab=page.getByRole('tab',{name:/^Cấu trúc và dữ liệu 2/});
  const secondTablePanel=page.locator('#'+await secondTableTab.getAttribute('aria-controls'));
  const secondTableInput=secondTablePanel.getByRole('combobox',{name:'FROM',exact:true});
  await secondTableInput.fill('danh');
  await secondTablePanel.getByRole('option',{name:'DanhMuc_Archive',exact:true}).click();
  await secondTablePanel.locator('.data-grid td[title="1"]').waitFor();
  const secondTableName=await secondTableInput.inputValue();
  await firstTableTab.click();
  check(await tableInput.inputValue()==='DanhMuc' && secondTableName==='DanhMuc_Archive',
    'Independent inspection tabs retain their selected tables');
  check(await page.evaluate(()=>new Set(window.__nativeCalls.filter(call=>call.method==='table.view').map(call=>call.payload.scope)).size===2),
    'Inspection data previews use independent native scopes');
  check(await page.evaluate(()=>window.__nativeCalls.filter(call=>call.method==='table.catalog').length===1),
    'Inspection tabs reuse the cached catalog for the same connection');
  await page.getByRole('button',{name:'SQL Profiler',exact:true}).click();
  await secondTableTab.click();
  const tableDatabase=page.getByRole('button',{name:'Cơ sở dữ liệu',exact:true});
  const nextDb=(await tableDatabase.textContent()).includes('App')?'Sys':'App';
  await tableDatabase.click({button:'right'});
  await page.waitForFunction(name=>window.__nativeCalls.filter(call=>call.method==='clipboard.write').at(-1)?.payload.text===name,
    nextDb==='Sys'?'Fixture_App':'Fixture_Sys');
  await tableDatabase.click();
  check(await page.getByRole('option',{name:nextDb,exact:true}).isVisible(),'App/Sys database dropdown renders above the workspace');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Alt+d');
  await page.waitForFunction(label=>document.querySelector('button[aria-label="Cơ sở dữ liệu"]')?.textContent?.includes(label),nextDb);
  check(await secondTablePanel.locator('.data-grid').count()===0 &&
    await secondTableInput.inputValue()==='DanhMuc_Archive','Switching App/Sys keeps the table name and clears the old preview');
  await secondTablePanel.getByRole('button',{name:'Chạy',exact:true}).click();
  await page.waitForFunction(db=>window.__nativeCalls.filter(c=>c.method==='table.view').at(-1)?.payload.targetId===db,
    nextDb==='Sys'?'project-sys':'project-app');
  check(true,'Table inspection reads from the selected App or Sys connection');
  await page.screenshot({path:out+'/sql-workspace-tabs.png'});
  await page.setViewportSize({width:375,height:600});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),
    'Multiple SQL tools fit within the narrow workbench');
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'Đóng SQL Profiler'}).click();
  await page.getByRole('button',{name:/^Đóng Cấu trúc và dữ liệu 2/}).click();
  await page.getByRole('button',{name:/^Đóng Cấu trúc và dữ liệu ·/}).click();
  const separator=page.getByRole('separator',{name:'Đổi chiều cao panel kết quả'});
  const panel=page.locator('#results-panel');
  const previousHeight=(await panel.boundingBox()).height;
  const handle=await separator.boundingBox();
  await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
  await page.mouse.down();await page.mouse.move(handle.x+handle.width/2,handle.y-90,{steps:12});await page.mouse.up();
  check((await panel.boundingBox()).height>previousHeight+50,'Dragging the top separator increases results height');
  await separator.press('ArrowDown');
  check((await panel.boundingBox()).height<previousHeight+90,'Keyboard separator adjustment reduces results height');
  writeFileSync(out+'/startup-timing.json',JSON.stringify(await page.evaluate(()=>performance.getEntriesByName('startup.picker').map(e=>({durationMs:e.duration}))),null,2));
  check(await page.locator('.document-tabs').evaluate(e=>e.getBoundingClientRect().height)<=32,'Document tabs use compact 32px height');
  for(const [width,height] of [[1440,900],[1280,600],[960,480],[375,600]]){await page.setViewportSize({width,height});await page.waitForTimeout(80);check(await page.evaluate(()=>{const f=document.querySelector('.statusbar').getBoundingClientRect(),w=document.querySelector('.workbench').getBoundingClientRect(),a=document.querySelector('.editor-area').getBoundingClientRect();return f.bottom<=innerHeight+1&&f.height>=27&&w.bottom<=f.top+1&&a.bottom<=f.top+1;}),'Bottom status and workbench remain within '+width+'x'+height);}
  await page.setViewportSize({width:375,height:900});await page.getByRole('button',{name:'File dự án',exact:true}).click();await page.waitForTimeout(100);
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'375px workbench does not overflow page');
  await page.screenshot({path:out+'/mobile-code-dark.png'});
  await page.setViewportSize({width:1440,height:900});
  await page.evaluate(()=>{window.__bulkOpenCount=36;});
  await page.keyboard.press('Control+o');
  await page.getByRole('tab',{name:'bulk-35.xml',exact:true,selected:true}).waitFor();
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='xml.diagnostics'&&call.payload.text==='<root>bulk-35</root>'));
  check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='xml.diagnostics'&&call.payload.text==='<root>bulk-0</root>')),
    'Bulk open defers loading and validating inactive files');
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='project.history.record'&&call.payload.path.endsWith('\\bulk-35.xml')));
  check(await page.evaluate(()=>!window.__nativeCalls.some(call=>call.method==='project.history.record'&&call.payload.path.endsWith('\\bulk-0.xml'))),
    'History records the displayed file without adding background tabs');
  await page.getByRole('tab',{name:'bulk-0.xml',exact:true}).click();
  await page.waitForFunction(()=>window.__nativeCalls.some(call=>call.method==='xml.diagnostics'&&call.payload.text==='<root>bulk-0</root>'));
  await page.getByRole('button',{name:'Lịch sử',exact:true}).click();
  const projectHistory=page.locator('.history-group').filter({has:page.locator('summary').getByText('Dự án thử UI',{exact:true})});
  const header=projectHistory.locator(':scope > summary');
  await header.waitFor();
  check(await page.locator('.project-file-tree').getByText('Dự án lịch sử',{exact:true}).count()===0,
    'History only shows the current project');
  const historySearch=page.getByRole('searchbox',{name:'Tìm file hoặc thư mục trong lịch sử'});
  await historySearch.fill('BULK-0.XML');
  const historyFile=projectHistory.getByRole('button',{name:'bulk-0.xml',exact:true});
  await historyFile.waitFor();
  await header.click({button:'right'});
  await page.getByRole('menuitem',{name:'Close project',exact:true}).click();
  await historyFile.waitFor({state:'detached'});
  check(await page.getByRole('tab',{name:'bulk-0.xml',exact:true}).isVisible() &&
    await page.evaluate(()=>window.__nativeCalls.some(call=>call.method==='project.history.clear'&&call.payload.id==='fixture')),
    'Close project clears history and keeps editor tabs open');
  if(errors.length)console.log(JSON.stringify(errors,null,2));check(errors.length===0,'No uncaught browser errors');
  writeFileSync(out+'/interaction-report.json',JSON.stringify({passed:true,checks,transport:'explicit browser fixture; not a .NET/SQL integration test',errors},null,2));
  }
  }
}finally{await browser.close();}
