//! Windows-only user vault and HTTPS transport. All handles stay on the blocking worker.
use super::{Provider, Result};
use std::{
    ffi::c_void,
    ptr::{null, null_mut},
};
use windows_sys::Win32::{
    Foundation::{GetLastError, ERROR_NOT_FOUND},
    Networking::WinHttp::*,
    Security::Credentials::*,
};

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain([0]).collect()
}
fn target(provider: Provider, id: &str) -> Result<Vec<u16>> {
    if id.len() != 32 || !id.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("vault");
    }
    Ok(wide(&format!("PocketFirm/{}/{id}", provider.name())))
}
pub fn write(provider: Provider, id: &str, key: &str) -> Result<()> {
    write_secret(target(provider, id)?, key)
}
pub(crate) fn write_secret(mut name: Vec<u16>, key: &str) -> Result<()> {
    let mut user = wide("Pocket Firm");
    let cred = CREDENTIALW {
        Type: CRED_TYPE_GENERIC,
        TargetName: name.as_mut_ptr(),
        UserName: user.as_mut_ptr(),
        CredentialBlob: key.as_ptr().cast_mut(),
        CredentialBlobSize: key.len() as u32,
        Persist: CRED_PERSIST_LOCAL_MACHINE,
        ..Default::default()
    };
    // CredWrite copies the input bytes before returning.
    if unsafe { CredWriteW(&cred, 0) } == 0 {
        return Err("vault");
    }
    Ok(())
}
pub fn read(provider: Provider, id: &str) -> Result<String> {
    let key = read_secret(target(provider, id)?)?;
    super::validate(provider, &key)?;
    Ok(key)
}
pub(crate) fn read_secret(name: Vec<u16>) -> Result<String> {
    let mut p = null_mut();
    // CredRead allocates both the record and its blob. Copy before freeing the record.
    unsafe {
        if CredReadW(name.as_ptr(), CRED_TYPE_GENERIC, 0, &mut p) == 0 {
            return Err(if GetLastError() == ERROR_NOT_FOUND {
                "missing"
            } else {
                "vault"
            });
        }
        let bytes = if (*p).CredentialBlob.is_null() {
            vec![]
        } else {
            std::slice::from_raw_parts((*p).CredentialBlob, (*p).CredentialBlobSize as usize)
                .to_vec()
        };
        CredFree(p.cast());
        let key = String::from_utf8(bytes).map_err(|_| "vault")?;

        Ok(key)
    }
}
pub fn remove(provider: Provider, id: &str) -> Result<()> {
    remove_secret(target(provider, id)?)
}
pub(crate) fn remove_secret(name: Vec<u16>) -> Result<()> {
    unsafe {
        if CredDeleteW(name.as_ptr(), CRED_TYPE_GENERIC, 0) == 0
            && GetLastError() != ERROR_NOT_FOUND
        {
            return Err("vault");
        }
    }
    Ok(())
}

struct Handle(*mut c_void);
impl Handle {
    fn new(p: *mut c_void) -> Result<Self> {
        if p.is_null() {
            Err("network")
        } else {
            Ok(Self(p))
        }
    }
}
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            WinHttpCloseHandle(self.0);
        }
    }
}

fn open(provider: Provider, path: &str, method: &str) -> Result<(Handle, Handle, Handle)> {
    let host = wide(provider.host());
    let path = wide(path);
    // Synchronous WinHTTP. Never follow redirects or send ambient Windows credentials.
    unsafe {
        let session = Handle::new(WinHttpOpen(
            wide("PocketFirm").as_ptr(),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            null(),
            null(),
            0,
        ))?;
        if WinHttpSetTimeouts(session.0, 5000, 5000, 5000, 10000) == 0 {
            return Err("network");
        }
        let connection = Handle::new(WinHttpConnect(session.0, host.as_ptr(), 443, 0))?;
        let req = Handle::new(WinHttpOpenRequest(
            connection.0,
            wide(method).as_ptr(),
            path.as_ptr(),
            null(),
            null(),
            null(),
            WINHTTP_FLAG_SECURE,
        ))?;
        let disabled =
            WINHTTP_DISABLE_REDIRECTS | WINHTTP_DISABLE_COOKIES | WINHTTP_DISABLE_AUTHENTICATION;
        if WinHttpSetOption(
            req.0,
            WINHTTP_OPTION_DISABLE_FEATURE,
            (&disabled as *const u32).cast(),
            4,
        ) == 0
        {
            return Err("network");
        }
        Ok((req, connection, session))
    }
}

pub fn get(provider: Provider, path: &str, key: &str) -> Result<Vec<u8>> {
    let headers = wide(&match provider {
        Provider::Google => format!("x-goog-api-key: {key}\r\n"),
        Provider::Anthropic => format!("x-api-key: {key}\r\nanthropic-version: 2023-06-01\r\n"),
        _ => format!("Authorization: Bearer {key}\r\n"),
    });
    let (req, _connection, _session) = open(provider, path, "GET")?;
    unsafe {
        if WinHttpSendRequest(
            req.0,
            headers.as_ptr(),
            (headers.len() - 1) as u32,
            null(),
            0,
            0,
            0,
        ) == 0
            || WinHttpReceiveResponse(req.0, null_mut()) == 0
        {
            return Err("network");
        }
        let mut status = 0u32;
        let mut size = 4;
        if WinHttpQueryHeaders(
            req.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            (&mut status as *mut u32).cast(),
            &mut size,
            null_mut(),
        ) == 0
        {
            return Err("network");
        }
        match status {
            200 => (),
            400 => return Err("badRequest"),
            401 => return Err("invalid"),
            403 => return Err("denied"),
            429 => return Err("limited"),
            _ => return Err("network"),
        }
        let mut bytes = Vec::new();
        let mut buffer = [0u8; 16384];
        let start = std::time::Instant::now();
        loop {
            let mut n = 0;
            if start.elapsed().as_secs() > 20
                || WinHttpReadData(
                    req.0,
                    buffer.as_mut_ptr().cast(),
                    buffer.len() as u32,
                    &mut n,
                ) == 0
            {
                return Err("network");
            }
            if n == 0 {
                break;
            }
            if bytes.len() + n as usize > 8 * 1024 * 1024 {
                return Err("response");
            }
            bytes.extend_from_slice(&buffer[..n as usize]);
        }
        Ok(bytes)
    }
}

// Keep parent handles alive until the request body is dropped.
struct ChatBody {
    request: Handle,
    _connection: Handle,
    _session: Handle,
}
impl std::io::Read for ChatBody {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        let mut n = 0;
        if unsafe {
            WinHttpReadData(
                self.request.0,
                buf.as_mut_ptr().cast(),
                buf.len().min(16384) as u32,
                &mut n,
            )
        } == 0
        {
            return Err(std::io::Error::last_os_error());
        }
        Ok(n as usize)
    }
}

pub(super) fn chat(
    key: &str,
    body: &[u8],
    request: &crate::inference::Request<'_>,
) -> super::completion::Reply {
    post_chat(Provider::OpenRouter, key, body, request)
}

pub(super) fn post_chat(
    provider: Provider,
    key: &str,
    body: &[u8],
    request: &crate::inference::Request<'_>,
) -> super::completion::Reply {
    use crate::inference::Failure;
    let path = super::completion::path(provider)?;
    let (req, connection, session) =
        open(provider, path, "POST").map_err(|_| Failure::Unavailable)?;
    let headers = wide(&format!(
        "Authorization: Bearer {key}\r\nContent-Type: application/json\r\n"
    ));
    let len = u32::try_from(body.len()).map_err(|_| Failure::Invalid)?;
    request.check_stop()?;
    if let crate::inference::Origin::Conversation{current,..}=request.origin {
        if !current(){return Err(Failure::Cancelled);}
    }
    unsafe {
        // Once dispatch starts a lost acknowledgement may still be billable.
        if WinHttpSendRequest(
            req.0,
            headers.as_ptr(),
            (headers.len() - 1) as u32,
            body.as_ptr().cast(),
            len,
            len,
            0,
        ) == 0
            || request.check_stop().is_err()
            || WinHttpReceiveResponse(req.0, null_mut()) == 0
        {
            return Err(Failure::Uncertain);
        }
        let mut status = 0u32;
        let mut size = 4;
        if WinHttpQueryHeaders(
            req.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            null(),
            (&mut status as *mut u32).cast(),
            &mut size,
            null_mut(),
        ) == 0
        {
            return Err(Failure::Uncertain);
        }
        Ok((
            status,
            Box::new(ChatBody {
                request: req,
                _connection: connection,
                _session: session,
            }),
        ))
    }
}
