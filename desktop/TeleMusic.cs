using System;
using System.IO;
using System.Drawing;
using System.Diagnostics;
using System.Net;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

static class Program {
    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new MusicWindow());
    }
}
class MusicWindow : Form {
    readonly WebView2 web = new WebView2();
    readonly Label status = new Label();
    readonly string root = Path.GetFullPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ".."));
    readonly string cache = @"E:\TeleMusic-cache";
    const string address = "http://127.0.0.1:3000/";
    Process server;
    public MusicWindow() {
        Text = "TeleMusic — Sound in Glass";
        Size = new Size(1440, 900); MinimumSize = new Size(800, 540);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(20, 22, 28);
        status.Dock = DockStyle.Fill; status.ForeColor = Color.White;
        status.Font = new Font("Segoe UI", 14);
        status.TextAlign = ContentAlignment.MiddleCenter;
        status.Text = "TeleMusic\nInitialisation de l'application...";
        web.Dock = DockStyle.Fill; web.Visible = false;
        Controls.Add(web); Controls.Add(status); status.BringToFront();
        Shown += async (s,e) => await Initialize();
    }
    async Task<bool> Ready() {
        try { var req = (HttpWebRequest)WebRequest.Create(address);
            req.Timeout=3000; req.ReadWriteTimeout=3000; req.Proxy=null;
            using(var response = (HttpWebResponse)await req.GetResponseAsync()) return response.StatusCode == HttpStatusCode.OK;
        } catch { return false; }
    }
    async Task Initialize() {
        try {
            Directory.CreateDirectory(Path.Combine(cache,"webview-profile"));
            Directory.CreateDirectory(Path.Combine(cache,"temp"));
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(cache,"webview-profile"));
            await web.EnsureCoreWebView2Async(env);
            web.CoreWebView2.Settings.AreDevToolsEnabled = false;
            web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
            web.CoreWebView2.NavigationStarting += (s,e) => { Uri u; if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out u) || u.Scheme != "http" || u.Host != "127.0.0.1" || u.Port != 3000) e.Cancel=true; };
            web.CoreWebView2.NewWindowRequested += (s,e) => { e.Handled=true; };
            bool launched=false;
            for(int i=0;i<240;i++) {
                if(IsDisposed) return;
                if(await Ready()) { status.Visible=false; web.Visible=true; web.CoreWebView2.Navigate(address); return; }
                if(!launched && File.Exists(Path.Combine(root,@"node_modules\.bin\next.cmd")) && !ProcessExists(20464)) {
                    launched=true;
                    var info = new ProcessStartInfo(@"C:\Program Files\nodejs\node.exe", "\""+Path.Combine(root,@"node_modules\next\dist\bin\next")+"\" dev --hostname 127.0.0.1 --port 3000");
                    info.WorkingDirectory=root; info.UseShellExecute=false; info.CreateNoWindow=true;
                    info.EnvironmentVariables["TEMP"]=Path.Combine(cache,"temp");
                    info.EnvironmentVariables["TMP"]=Path.Combine(cache,"temp");
                    info.EnvironmentVariables["npm_config_cache"]=Path.Combine(cache,"npm");
                    info.EnvironmentVariables["NEXT_TELEMETRY_DISABLED"]="1";
                    server=Process.Start(info);
                }
                status.Text = "TeleMusic\n"+(File.Exists(Path.Combine(root,@"node_modules\.bin\next.cmd")) ? "Démarrage du moteur local..." : "Installation des dépendances sur E:...");
                await Task.Delay(2000);
            }
            status.Text="Le serveur local ne répond pas. Consultez les journaux npm et relancez TeleMusic.";
        } catch(Exception ex) { status.Text="TeleMusic : "+ex.Message; }
    }
    static bool ProcessExists(int pid) { try { using(var p=Process.GetProcessById(pid)) return !p.HasExited; } catch {return false;} }
    protected override void OnFormClosed(FormClosedEventArgs e) {
        if(server!=null) { try {if(!server.HasExited) server.Kill();} catch{} server.Dispose(); }
        base.OnFormClosed(e);
    }
}
