# Reads Windows mandatory integrity levels (IL) for the current process and the
# requested paths, then prints one JSON object. The integrity label is a SACL
# ACE; its SID sub-authority is locale independent, so callers compare RIDs
# instead of parsing localized `icacls` text.
#
# RID values: 0x1000 Low, 0x2000 Medium, 0x3000 High, 0x4000 System.
# A path without an integrity ACE reports 0 (Windows treats it as Medium).
# Negative values are Win32 errors (for example -2 when the path is missing).
#
# Input (stdin, UTF-8 JSON): {"paths": ["C:\\...", "..."]}
# This script only reads security information. It never changes ACLs or labels.

$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding($false)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

$source = @'
using System;
using System.Runtime.InteropServices;

public static class BgmIntegrity
{
    const uint TOKEN_QUERY = 0x0008;
    const int TokenIntegrityLevel = 25;
    const int SE_FILE_OBJECT = 1;
    const uint LABEL_SECURITY_INFORMATION = 0x10;
    const byte SYSTEM_MANDATORY_LABEL_ACE_TYPE = 0x11;

    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);

    [DllImport("kernel32.dll")]
    static extern IntPtr GetCurrentProcess();

    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool GetTokenInformation(IntPtr token, int infoClass, IntPtr info, int length, out int returned);

    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);

    [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern uint GetNamedSecurityInfo(
        string name,
        int objectType,
        uint securityInfo,
        out IntPtr owner,
        out IntPtr group,
        out IntPtr dacl,
        out IntPtr sacl,
        out IntPtr securityDescriptor);

    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool GetAce(IntPtr acl, uint index, out IntPtr ace);

    [DllImport("advapi32.dll")]
    static extern IntPtr GetSidSubAuthority(IntPtr sid, uint index);

    [DllImport("kernel32.dll")]
    static extern IntPtr LocalFree(IntPtr memory);

    static int Rid(IntPtr sid)
    {
        if (sid == IntPtr.Zero) return -3;
        return Marshal.ReadInt32(GetSidSubAuthority(sid, 0));
    }

    public static int ProcessRid()
    {
        IntPtr token;
        if (!OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, out token)) return -1;
        try
        {
            int length;
            GetTokenInformation(token, TokenIntegrityLevel, IntPtr.Zero, 0, out length);
            if (length <= 0) return -2;
            IntPtr buffer = Marshal.AllocHGlobal(length);
            try
            {
                int returned;
                if (!GetTokenInformation(token, TokenIntegrityLevel, buffer, length, out returned)) return -2;
                return Rid(Marshal.ReadIntPtr(buffer));
            }
            finally
            {
                Marshal.FreeHGlobal(buffer);
            }
        }
        finally
        {
            CloseHandle(token);
        }
    }

    public static int FileRid(string path)
    {
        IntPtr owner, group, dacl, sacl, descriptor;
        uint error = GetNamedSecurityInfo(
            path, SE_FILE_OBJECT, LABEL_SECURITY_INFORMATION,
            out owner, out group, out dacl, out sacl, out descriptor);
        if (error != 0) return -(int)error;
        try
        {
            if (sacl == IntPtr.Zero) return 0;
            int count = Marshal.ReadInt32(sacl, 4);
            for (int index = 0; index < count; index++)
            {
                IntPtr ace;
                if (!GetAce(sacl, (uint)index, out ace)) continue;
                if (Marshal.ReadByte(ace, 0) != SYSTEM_MANDATORY_LABEL_ACE_TYPE) continue;
                return Rid(IntPtr.Add(ace, 8));
            }
            return 0;
        }
        finally
        {
            LocalFree(descriptor);
        }
    }
}
'@

Add-Type -TypeDefinition $source -Language CSharp | Out-Null

$request = @{ paths = @() }
try {
  $raw = [Console]::In.ReadToEnd()
  if (-not [string]::IsNullOrWhiteSpace($raw)) {
    $request = $raw | ConvertFrom-Json
  }
} catch {
  # Fall back to "process only" when stdin is not a JSON request.
}

$paths = [ordered]@{}
foreach ($item in @($request.paths)) {
  if ([string]::IsNullOrWhiteSpace($item)) { continue }
  try {
    $paths[$item] = [BgmIntegrity]::FileRid($item)
  } catch {
    $paths[$item] = -999
  }
}

$result = [ordered]@{
  ok = $true
  process = [BgmIntegrity]::ProcessRid()
  paths = $paths
}

$result | ConvertTo-Json -Compress -Depth 5
