// DevOps Academy launcher.
//
// Starts the bundled Node.js server (runtime/node.exe app/server.js) on 127.0.0.1,
// waits until it is healthy, then opens the app in Brave (or the default browser).
// Close this window or press Ctrl+C to stop the app.
package main

import (
	"bufio"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const (
	appName     = "DevOps Academy"
	defaultPort = 4317
	dbName      = "devops-academy.db"
)

var settingsTemplate = `# DevOps Academy settings
# Lines starting with # are comments. Restart the app after changing anything.

# Turn on the AI Mentor: get a free key at https://aistudio.google.com/apikey
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional: full path to a browser to use instead of Brave / your default browser
BROWSER=

# Optional: port for the local server (default 4317)
PORT=
`

func main() {
	fmt.Printf("\n  %s\n  ─────────────────────────────\n", appName)
	base := exeDir()
	nodeBin := filepath.Join(base, "runtime", nodeName())
	appDir := filepath.Join(base, "app")
	if _, err := os.Stat(filepath.Join(appDir, "server.js")); err != nil {
		fail("The app files are missing. Keep \"DevOps Academy.exe\" inside the unzipped DevOps-Academy folder (next to the \"app\" and \"runtime\" folders).")
	}
	if _, err := os.Stat(nodeBin); err != nil {
		fail("The bundled runtime is missing: " + nodeBin)
	}

	settings := loadSettings(filepath.Join(base, "settings.txt"))
	dataDir := pickDataDir(base)
	dbPath := filepath.Join(dataDir, dbName)
	if _, err := os.Stat(dbPath); os.IsNotExist(err) {
		fmt.Println("  First run: preparing your learning database…")
		if err := copyFile(filepath.Join(appDir, "seed.db"), dbPath); err != nil {
			fail("Could not create the database: " + err.Error())
		}
	}
	secret := loadOrCreateSecret(filepath.Join(dataDir, "secret.txt"))

	port := defaultPort
	if p, err := strconv.Atoi(settings["PORT"]); err == nil && p > 1023 && p < 65536 {
		port = p
	}
	// Already running? Just open it again.
	if healthy(port) {
		url := fmt.Sprintf("http://localhost:%d", port)
		fmt.Println("  Already running — opening", url)
		openBrowser(url, settings["BROWSER"])
		time.Sleep(1500 * time.Millisecond)
		return
	}
	port = freePort(port)
	url := fmt.Sprintf("http://localhost:%d", port)

	// The server runs with app/ as its working directory, so the usual location is a short relative path.
	dbURL := "file:" + filepath.ToSlash(dbPath)
	if dataDir == filepath.Join(base, "data") {
		dbURL = "file:../data/" + dbName
	}

	env := append(os.Environ(),
		"NODE_ENV=production",
		"HOSTNAME=127.0.0.1",
		"PORT="+strconv.Itoa(port),
		"APP_URL="+url,
		"BETTER_AUTH_URL="+url,
		"BETTER_AUTH_SECRET="+secret,
		"DATABASE_URL="+dbURL,
		"NEXT_TELEMETRY_DISABLED=1",
	)
	for _, k := range []string{"GEMINI_API_KEY", "GEMINI_MODEL", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"} {
		if v := settings[k]; v != "" {
			env = append(env, k+"="+v)
		}
	}

	logFile, _ := os.Create(filepath.Join(dataDir, "server.log"))
	cmd := exec.Command(nodeBin, "server.js")
	cmd.Dir = appDir
	cmd.Env = env
	if logFile != nil {
		cmd.Stdout, cmd.Stderr = logFile, logFile
	}
	fmt.Println("  Starting the local server…")
	if err := cmd.Start(); err != nil {
		fail("Could not start the server: " + err.Error())
	}

	exited := make(chan error, 1)
	go func() { exited <- cmd.Wait() }()
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)

	deadline := time.Now().Add(90 * time.Second)
	for !healthy(port) {
		select {
		case err := <-exited:
			fmt.Println("\n  The server stopped unexpectedly:", err)
			printLogTail(filepath.Join(dataDir, "server.log"))
			pause()
			os.Exit(1)
		case <-sig:
			stop(cmd)
			return
		case <-time.After(400 * time.Millisecond):
		}
		if time.Now().After(deadline) {
			stop(cmd)
			printLogTail(filepath.Join(dataDir, "server.log"))
			fail("The server did not become ready within 90 seconds.")
		}
	}

	fmt.Println()
	fmt.Println("  ✔ Running at", url)
	if settings["GEMINI_API_KEY"] == "" {
		fmt.Println("  · AI Mentor is off. Add GEMINI_API_KEY in settings.txt to turn it on.")
	}
	fmt.Println("  · Your progress is saved in:", dataDir)
	fmt.Println()
	fmt.Println("  Keep this window open while you learn.")
	fmt.Println("  Close it (or press Ctrl+C) to stop DevOps Academy.")
	fmt.Println()
	openBrowser(url, settings["BROWSER"])

	select {
	case <-sig:
		fmt.Println("  Stopping…")
		stop(cmd)
	case err := <-exited:
		fmt.Println("\n  The server stopped:", err)
		printLogTail(filepath.Join(dataDir, "server.log"))
		pause()
	}
}

func nodeName() string {
	if runtime.GOOS == "windows" {
		return "node.exe"
	}
	return "node"
}

func exeDir() string {
	exe, err := os.Executable()
	if err != nil {
		fail(err.Error())
	}
	if real, err := filepath.EvalSymlinks(exe); err == nil {
		exe = real
	}
	return filepath.Dir(exe)
}

// pickDataDir prefers DevOps-Academy\data next to the exe, falling back to the user profile
// when the folder is read-only (for example inside Program Files).
func pickDataDir(base string) string {
	candidates := []string{filepath.Join(base, "data")}
	if dir, err := os.UserConfigDir(); err == nil {
		candidates = append(candidates, filepath.Join(dir, "DevOpsAcademy"))
	}
	for _, d := range candidates {
		if os.MkdirAll(d, 0o755) == nil {
			probe := filepath.Join(d, ".write-test")
			if f, err := os.Create(probe); err == nil {
				f.Close()
				os.Remove(probe)
				return d
			}
		}
	}
	fail("No writable folder for your data. Move the DevOps-Academy folder somewhere like Documents and try again.")
	return ""
}

func loadSettings(path string) map[string]string {
	out := map[string]string{}
	f, err := os.Open(path)
	if os.IsNotExist(err) {
		_ = os.WriteFile(path, []byte(strings.ReplaceAll(settingsTemplate, "\n", lineEnding())), 0o644)
		return out
	}
	if err != nil {
		return out
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		v = strings.Trim(strings.TrimSpace(v), `"'`)
		out[strings.TrimSpace(k)] = v
	}
	return out
}

func lineEnding() string {
	if runtime.GOOS == "windows" {
		return "\r\n"
	}
	return "\n"
}

func loadOrCreateSecret(path string) string {
	if b, err := os.ReadFile(path); err == nil && len(strings.TrimSpace(string(b))) >= 32 {
		return strings.TrimSpace(string(b))
	}
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		fail("Could not create a secret: " + err.Error())
	}
	s := hex.EncodeToString(buf)
	_ = os.WriteFile(path, []byte(s), 0o600)
	return s
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	tmp := dst + ".tmp"
	out, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if _, err := io.Copy(out, in); err != nil {
		out.Close()
		return err
	}
	if err := out.Close(); err != nil {
		return err
	}
	return os.Rename(tmp, dst)
}

func healthy(port int) bool {
	c := http.Client{Timeout: 1500 * time.Millisecond}
	resp, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/api/health", port))
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
	return resp.StatusCode == 200 && strings.Contains(string(b), `"status":"ok"`) && strings.Contains(string(b), `"challengeDays"`)
}

func freePort(start int) int {
	for p := start; p < start+20; p++ {
		l, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if err == nil {
			l.Close()
			return p
		}
	}
	fail(fmt.Sprintf("Ports %d–%d are all in use. Set PORT=... in settings.txt.", start, start+19))
	return 0
}

func openBrowser(url, custom string) {
	if custom != "" {
		if err := exec.Command(custom, url).Start(); err == nil {
			return
		}
		fmt.Println("  Could not start BROWSER from settings.txt; trying Brave.")
	}
	if b := findBrave(); b != "" {
		if err := exec.Command(b, url).Start(); err == nil {
			fmt.Println("  Opened in Brave.")
			return
		}
	}
	var err error
	switch runtime.GOOS {
	case "windows":
		err = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		err = exec.Command("open", url).Start()
	default:
		err = exec.Command("xdg-open", url).Start()
	}
	if err != nil {
		fmt.Println("  Open this address in your browser:", url)
	} else {
		fmt.Println("  Brave was not found, so your default browser was used.")
	}
}

func findBrave() string {
	if runtime.GOOS != "windows" {
		for _, p := range []string{"/usr/bin/brave-browser", "/usr/bin/brave", "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"} {
			if _, err := os.Stat(p); err == nil {
				return p
			}
		}
		return ""
	}
	rel := filepath.Join("BraveSoftware", "Brave-Browser", "Application", "brave.exe")
	for _, env := range []string{"ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA", "ProgramW6432"} {
		if root := os.Getenv(env); root != "" {
			p := filepath.Join(root, rel)
			if _, err := os.Stat(p); err == nil {
				return p
			}
		}
	}
	// Registry "App Paths" entry, written by the Brave installer.
	for _, hive := range []string{`HKLM`, `HKCU`} {
		out, err := exec.Command("reg", "query", hive+`\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\brave.exe`, "/ve").Output()
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(out), "\n") {
			if i := strings.Index(line, "REG_SZ"); i >= 0 {
				p := strings.TrimSpace(line[i+len("REG_SZ"):])
				if _, err := os.Stat(p); err == nil {
					return p
				}
			}
		}
	}
	return ""
}

func stop(cmd *exec.Cmd) {
	if cmd.Process == nil {
		return
	}
	if runtime.GOOS == "windows" {
		_ = exec.Command("taskkill", "/T", "/F", "/PID", strconv.Itoa(cmd.Process.Pid)).Run()
	} else {
		_ = cmd.Process.Signal(syscall.SIGTERM)
	}
}

func printLogTail(path string) {
	b, err := os.ReadFile(path)
	if err != nil || len(b) == 0 {
		return
	}
	lines := strings.Split(strings.TrimSpace(string(b)), "\n")
	if len(lines) > 15 {
		lines = lines[len(lines)-15:]
	}
	fmt.Println("\n  Last lines of the server log (" + path + "):")
	for _, l := range lines {
		fmt.Println("    " + l)
	}
}

func fail(msg string) {
	fmt.Println("\n  ✖ " + msg)
	pause()
	os.Exit(1)
}

func pause() {
	fmt.Print("\n  Press Enter to close this window.")
	_, _ = bufio.NewReader(os.Stdin).ReadString('\n')
}
