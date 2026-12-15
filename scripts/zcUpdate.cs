using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Text;
using Microsoft.Win32;
class Update {
 const string exe="LSCode.WebView.exe";
 static string Q(string path){return "\""+path+"\"";}
 static void Run(string dir,string tool,string args,bool copy=false){
   var start=new ProcessStartInfo(tool,args){WorkingDirectory=dir,UseShellExecute=false};
   using(var p=Process.Start(start)){
     p.WaitForExit();
     if(p.ExitCode<0 || p.ExitCode>(copy?7:0)) throw new Exception(tool+" lỗi "+p.ExitCode);
   }
 }
 static void Copy(string src,string dst,string extra){
   Run(Path.GetTempPath(),Path.Combine(Environment.SystemDirectory,"robocopy.exe"),Q(src)+" "+Q(dst)+" /E /XJ /R:1 /W:1 /NFL /NDL /NJH /NJS /NP "+extra,true);
 }
 static string Find(string name, params string[] folders){
   foreach(var folder in Environment.GetEnvironmentVariable("PATH").Split(';').Concat(folders)){
     if(String.IsNullOrWhiteSpace(folder))continue;
     string location=folder.Trim().Trim('"');
     if(!Path.IsPathRooted(location))continue;
     string file=Path.Combine(location,name);
     if(File.Exists(file))return file;
   }
   throw new FileNotFoundException("Không tìm thấy "+name+". Hãy cài công cụ này và mở lại LSCode.");
 }
 static int Main(string[] args){
   Console.OutputEncoding=Encoding.UTF8;
   bool auto=args.Length==3 && (args[1]=="--restart" || args[1]=="--after-exit");
   string restartPath=null;
   try{
     string dir=args.Length>0?args[0]:Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Uninstall\LSCode.WebView_is1","InstallLocation",null) as string;
     if(String.IsNullOrEmpty(dir)) dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),@"Programs\LSCode WebView");
     if(!auto && !File.Exists(Path.Combine(dir,exe))){
       Console.WriteLine("Chọn thư mục đã cài LSCode (nhập đường dẫn):");
       dir=(Console.ReadLine()??"").Trim().Trim('"');
     }
     if(String.IsNullOrWhiteSpace(dir)) throw new Exception("Thiếu đường dẫn.");
     dir=Path.GetFullPath(dir).TrimEnd('\\');
     if(!File.Exists(Path.Combine(dir,exe)) || !File.Exists(Path.Combine(dir,"LSCode.WebView.dll")) || !Path.IsPathRooted(dir) || (File.GetAttributes(dir)&FileAttributes.ReparsePoint)!=0) throw new Exception("Thư mục LSCode không hợp lệ.");
     if(auto){
       Console.Title="Cập nhật LSCode";
       Console.WriteLine("Đang chờ LSCode đóng...");
       Process parent=null;
       try{parent=Process.GetProcessById(int.Parse(args[2]));}catch(ArgumentException){}
       using(parent) if(parent!=null && !parent.WaitForExit(120000))throw new Exception("LSCode chưa đóng.");
       if(args[1]=="--restart")restartPath=Path.Combine(dir,exe);
       Environment.SetEnvironmentVariable("GIT_TERMINAL_PROMPT","0");
     }
     string tmp=Path.Combine(Path.GetTempPath(),"LSCode-"+Guid.NewGuid().ToString("N"));
     Directory.CreateDirectory(tmp);
     try{
       Console.WriteLine("Đang tải bản LSCode mới nhất...");
       string tools=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@".cache\codex-runtimes\codex-primary-runtime\dependencies");
       string pf=Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
       string gitPath=Find("git.exe",Path.Combine(pf,@"Git\cmd"),Path.Combine(tools,@"native\git\cmd"));
       string node=Find("node.exe",Path.Combine(pf,"nodejs"),Path.Combine(tools,@"node\bin"));
       string dotnet=Find("dotnet.exe",Path.Combine(pf,"dotnet"));
       Environment.SetEnvironmentVariable("PATH",Path.GetDirectoryName(node)+";"+Path.GetDirectoryName(gitPath)+";"+Environment.GetEnvironmentVariable("PATH"));
       Run(tmp,gitPath,"clone --no-tags --depth 1 --single-branch --branch main https://github.com/longle993/LTHO-LSCode.git repo");
       string repo=Path.Combine(tmp,"repo"), web=Path.Combine(repo,@"src\LSCode.Web");
       string id;
       using(var git=Process.Start(new ProcessStartInfo(gitPath,"rev-parse HEAD"){WorkingDirectory=repo,UseShellExecute=false,RedirectStandardOutput=true})){
         id=git.StandardOutput.ReadToEnd().Trim();git.WaitForExit();
         if(git.ExitCode!=0 || id.Length!=40)throw new Exception("Không xác định được commit.");
       }
       if(File.ReadAllText(Path.Combine(repo,".git","HEAD")).Trim()!="ref: refs/heads/main")
         throw new Exception("Chỉ được cập nhật từ nhánh main.");
       Run(repo,gitPath,"diff --exit-code --quiet HEAD refs/remotes/origin/main");
       string marker=Path.Combine(dir,"LSCode.version");
       string old=File.Exists(marker)?File.ReadAllText(marker).Trim():"chưa rõ";
       Console.WriteLine(dir+"\nHiện tại: "+old+"\nBản mới: main "+id);
       if(old=="main "+id){Console.WriteLine("Đã là bản mới nhất.");return 0;}
       if(!auto){
         Console.WriteLine("Nhập Y để cập nhật LSCode.");
         if(!String.Equals(Console.ReadLine(),"y",StringComparison.OrdinalIgnoreCase))return 0;
       }
       string npm=Path.Combine(Path.GetDirectoryName(node),@"node_modules\npm\bin\npm-cli.js");
       if(!File.Exists(npm))npm=Path.GetFullPath(Path.Combine(dir,@"..\tooling\npm\package\bin\npm-cli.js"));
       if(!File.Exists(npm))npm=Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,@"..\tooling\npm\package\bin\npm-cli.js"));
       if(!File.Exists(npm))Find("npm.cmd");
       Run(web,node,"--version");
       Run(repo,dotnet,"--version");
       foreach(string cmd in new[]{"ci --no-fund --no-audit","run build"}){
         if(File.Exists(npm)) Run(web,node,Q(npm)+" "+cmd);
         else Run(web,Path.Combine(Environment.SystemDirectory,"cmd.exe"),"/d /c npm.cmd "+cmd);
       }
       string pub=Path.Combine(tmp,"publish");
       Run(repo,dotnet,@"publish src\LSCode.Desktop\LSCode.Desktop.csproj -c Release -r win-x64 --self-contained true -m:1 -o "+Q(pub));
       foreach(string file in new[]{exe,"LSCode.WebView.dll",@"wwwroot\index.html","LSCode.TraceHost.exe"})
         if(new FileInfo(Path.Combine(pub,file)).Length==0)throw new Exception(file);
       File.WriteAllText(Path.Combine(pub,"LSCode.version"),"main "+id);
       while(Process.GetProcessesByName("LSCode.WebView").Any(p=>{
         using(p) return !p.HasExited && String.Equals(p.MainModule.FileName,Path.Combine(dir,exe),StringComparison.OrdinalIgnoreCase);
       })){
         if(auto){
           restartPath=null;
           throw new Exception("LSCode đang chạy trong một phiên khác. Hãy đóng tất cả các phiên rồi thử lại.");
         }
         Console.WriteLine("Hãy lưu công việc, đóng LSCode rồi nhấn Enter để cài. Nhập N để hủy.");
         if(Console.ReadLine()!="")return 0;
       }
       string next=dir+".new-"+Guid.NewGuid().ToString("N"),backup=dir+".backup-"+DateTime.Now.ToString("yyyyMMdd-HHmmss");
       Copy(dir,next,"");
       Copy(pub,next,"/IS /IT /XF *.pdb unins*"+(File.Exists(Path.Combine(dir,"appsettings.json"))?" appsettings.json":""));
       Directory.Move(dir,backup);
       try{Directory.Move(next,dir);}catch{Directory.Move(backup,dir);throw;}
       Console.WriteLine("Đã cập nhật. Bản cũ: "+backup);
     }finally{try{if(Directory.Exists(Path.Combine(tmp,@"repo\.git"))) foreach(string f in Directory.GetFiles(Path.Combine(tmp,@"repo\.git"),"*",SearchOption.AllDirectories)) File.SetAttributes(f,FileAttributes.Normal);Directory.Delete(tmp,true);}catch{Console.WriteLine("Thư mục tạm: "+tmp);}}
     return 0;
   }catch(Exception ex){
     string message="Không cập nhật được: "+ex.Message;
     if(auto)System.Windows.Forms.MessageBox.Show(message,"LSCode");
     else Console.WriteLine(message);
     return 1;
   }
   finally{
     if(!auto){Console.WriteLine("Nhấn Enter để thoát.");Console.ReadLine();}
     if(restartPath!=null){
       try{Process.Start(new ProcessStartInfo(restartPath){WorkingDirectory=Path.GetDirectoryName(restartPath)});}
       catch(Exception ex){System.Windows.Forms.MessageBox.Show("Không thể mở lại LSCode. "+ex.Message,"LSCode");}
     }
   }
 }
}
