using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

static class Launcher
{
    const string Url = "http://127.0.0.1:41739/";
    const string Conflict = "A different version of Loot Forge or another app is using port 41739. Exit the older copy from its tray menu or terminal, then try again.";
    static readonly string Runtime = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "runtime");
    static bool headless;
    static Process child;

    sealed class Info
    {
        public string source { get; set; }
        public string version { get; set; }
        public string channel { get; set; }
    }

    static bool Ready()
    {
        // Windows may retry a refused HTTP connection for seconds. A short
        // bind on loopback distinguishes a free port from a slow service.
        using (var probe = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp))
        {
            try
            {
                probe.ExclusiveAddressUse = true;
                probe.Bind(new IPEndPoint(IPAddress.Loopback, 41739));
                return false;
            }
            catch (SocketException) { }
        }
        var request = (HttpWebRequest)WebRequest.Create(Url + "api/version");
        request.Proxy = null;
        request.AllowAutoRedirect = false;
        request.Timeout = request.ReadWriteTimeout = 1200;
        request.KeepAlive = false;
        try
        {
            using (var response = (HttpWebResponse)request.GetResponse())
            {
                if (response.StatusCode != HttpStatusCode.OK || response.ContentLength > 4096)
                    throw new InvalidOperationException(Conflict);
                using (var reader = new StreamReader(response.GetResponseStream()))
                {
                    var bytes = new char[4097];
                    int count = reader.ReadBlock(bytes, 0, bytes.Length);
                    if (count < bytes.Length)
                    {
                        var info = new JavaScriptSerializer().Deserialize<Info>(new string(bytes, 0, count));
                        if (info != null && info.source == Release.Source &&
                            info.version == Release.Version && info.channel == "Portable") return true;
                    }
                }
            }
        }
        catch (WebException e)
        {
            if (e.Response != null) e.Response.Dispose();
            if (e.Status == WebExceptionStatus.ConnectFailure) return false;
        }
        catch (ArgumentException) { }
        catch (IOException) { }
        throw new InvalidOperationException(Conflict);
    }

    static void Start()
    {
        using (var sha = SHA256.Create())
        {
            for (int i = 0; i < Release.Files.GetLength(0); i++)
            {
                string name = Release.Files[i, 0];
                string path = Path.Combine(Runtime, name);
                if (File.Exists(path))
                    using (var file = File.OpenRead(path))
                        if (BitConverter.ToString(sha.ComputeHash(file)).Replace("-", "").ToLowerInvariant()
                                == Release.Files[i, 1]) continue;
                throw new InvalidOperationException("Missing or mismatched " + name +
                    ". Extract the entire Loot Forge ZIP into a new folder, then open Loot Forge.exe there.");
            }
        }
        var start = new ProcessStartInfo(Path.Combine(Runtime, "node.exe"),
            "server.mjs --no-open --stop-on-input") {
            WorkingDirectory = Runtime,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        };
        child = Process.Start(start);
        child.BeginOutputReadLine();
        child.BeginErrorReadLine();
        var timer = Stopwatch.StartNew();
        while (timer.ElapsedMilliseconds < 10000 && !child.HasExited)
        {
            Thread.Sleep(120);
            if (Ready() && !child.HasExited) return;
        }
        throw new InvalidOperationException("The local editor could not start. Close older copies and try Start Loot Forge.cmd for diagnostic output.");
    }

    static void Stop()
    {
        if (child == null) return;
        using (child)
        {
            if (child.HasExited) return;
            try { child.StandardInput.Close(); }
            catch (IOException) { }
            if (!child.WaitForExit(5000))
            {
                try { child.Kill(); }
                catch (InvalidOperationException) { }
                throw new InvalidOperationException("The local editor did not stop normally.");
            }
        }
    }

    static void Open()
    {
        try
        {
            if (!Ready()) throw new InvalidOperationException();
            Process.Start(new ProcessStartInfo(Url) { UseShellExecute = true });
        }
        catch (Exception)
        {
            MessageBox.Show("Could not open the editor. Check that Loot Forge is still running and open " + Url +
                " in your browser.", "Loot Forge", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    static void RunTray()
    {
        Application.EnableVisualStyles();
        using (var icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath))
        using (var menu = new ContextMenuStrip())
        using (var tray = new NotifyIcon())
        using (var timer = new System.Windows.Forms.Timer())
        {
            menu.Items.Add("Open Loot Forge", null, delegate { Open(); });
            menu.Items.Add("Exit Loot Forge", null, delegate { Application.ExitThread(); });
            tray.Text = "Loot Forge " + Release.Version + " - Double-click to open";
            tray.Icon = icon;
            tray.ContextMenuStrip = menu;
            tray.DoubleClick += delegate { Open(); };
            tray.Visible = true;
            timer.Interval = 1500;
            timer.Tick += delegate {
                if (!child.HasExited) return;
                timer.Stop();
                MessageBox.Show("The local editor stopped. Reopen Loot Forge.exe to resume.", "Loot Forge");
                Application.ExitThread();
            };
            timer.Start();
            Open();
            Application.Run();
            tray.Visible = false;
        }
    }

    [STAThread]
    static int Main(string[] args)
    {
        headless = Array.IndexOf(args, "--smoke-test") >= 0;
        try
        {
            try
            {
                using (var gate = new Mutex(false, @"Local\LootForge.Start.41739"))
                {
                    try
                    {
                        if (!gate.WaitOne(15000))
                            throw new InvalidOperationException("Loot Forge is still starting. Please try again.");
                    }
                    catch (AbandonedMutexException) { }
                    try { if (!Ready()) Start(); }
                    finally { gate.ReleaseMutex(); }
                }
                if (headless)
                {
                    Console.WriteLine(child == null ? "reused" : "ready");
                    if (child != null) Console.ReadLine();
                }
                else if (child == null) Open();
                else RunTray();
                return 0;
            }
            finally { Stop(); }
        }
        catch (Exception e)
        {
            if (headless) Console.Error.WriteLine(e.Message);
            else MessageBox.Show(e.Message, "Loot Forge", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return 1;
        }
    }
}
