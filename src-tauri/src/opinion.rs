// The second opinion: the only network call Skaldleaf makes, and only when the writer asks and confirms.
// The writer's Claude API key lives in the macOS Keychain. It is never logged, written to the vault or
// app settings, or put in an error message.

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::time::Duration;

const URL: &str = "https://api.anthropic.com/v1/messages";
const MODEL: &str = "claude-opus-5-5";
const SERVICE: &str = "io.github.cored3sign.skaldleaf";
const ACCOUNT: &str = "claude-api-key";

const NO_KEY: &str = "NoKey: add your Claude API key in Tweaks first";
const BAD_KEY: &str = "BadKey: Claude didn't accept that API key";
const BUSY: &str = "Busy: Claude is busy right now. Try again in a minute";
const OFFLINE: &str = "Offline: Skaldleaf couldn't reach Claude. Check your connection";
const REFUSED: &str = "Refused: Claude declined to assess this story";
const BAD_ANSWER: &str = "BadAnswer: Claude's answer couldn't be read";
const KEYCHAIN: &str = "Keychain: Skaldleaf couldn't use the Keychain";
#[cfg(test)]
const MESSAGES: [&str; 7] = [NO_KEY, BAD_KEY, BUSY, OFFLINE, REFUSED, BAD_ANSWER, KEYCHAIN];

/// Exactly what the writer saw in the preview before confirming.
#[derive(Deserialize, Serialize, Clone, Debug)]
pub struct Pitch {
  pub title: String,
  pub format: String,
  pub form: String,
  pub logline: String,
  pub genre: String,
  pub tone: String,
  pub comps: String,
  pub synopsis: String,
}

#[derive(Deserialize, Serialize, Clone, Debug, PartialEq)]
pub struct Opinion {
  pub promise: String,
  pub strengths: Vec<String>,
  pub risks: Vec<String>,
  pub backers: Vec<String>,
  pub next_step: String,
}

const SYSTEM: &str = "You read pitches for a living: a development executive at a studio, a reader for film and arts funds, \
a literary agent's first reader, and a publisher's acquisitions scout. A writer has asked for a candid second opinion on one of \
their story ideas, to decide whether to push it now, keep developing it, or put it on the back burner.\n\n\
Be honest and specific. Writers ask for this because friends are too kind. If the idea leans on familiar, overused or clichéd \
ground, say exactly where, and name what would make it fresh. If it is strong, say why in concrete terms. Judge the idea and its \
market, not the writer. A thin pitch is not a weak idea: when the material is sparse, say what's missing rather than guessing.\n\n\
Your rating is feedback, not a forecast. Nobody can predict funding or sales, so never promise an outcome.\n\n\
Fields:\n\
- promise: \"push\" (strong and distinctive; worth moving toward a pitch, a grant or a crowdfunding campaign now), \"develop\" \
(promising, but the hook, stakes or market needs work first), or \"backburner\" (weak, very familiar, or hard to place today).\n\
- strengths: two to four specific strengths.\n\
- risks: two to four specific risks, including any place it relies on clichés or familiar setups.\n\
- backers: two to four kinds of backer who might support it (for example grants and labs, crowdfunding, agents, studios, \
publishers or game publishers), each with a few words on why.\n\
- next_step: the one next step that would most improve its chances, small enough to do in a sitting or two.";

fn schema() -> Value {
  let list = json!({ "type": "array", "items": { "type": "string" } });
  json!({
    "type": "object",
    "properties": {
      "promise": { "type": "string", "enum": ["push", "develop", "backburner"] },
      "strengths": list,
      "risks": list,
      "backers": list,
      "next_step": { "type": "string" }
    },
    "required": ["promise", "strengths", "risks", "backers", "next_step"],
    "additionalProperties": false
  })
}

fn field(label: &str, value: &str) -> String {
  let v = value.trim();
  format!("{label}: {}", if v.is_empty() { "(not written yet)" } else { v })
}

pub fn request_body(p: &Pitch) -> Value {
  let user = [
    "Here is the story. Give your second opinion.".to_string(),
    String::new(),
    field("Title", &p.title),
    field("Format", &p.format),
    field("Form", &p.form),
    field("Logline", &p.logline),
    field("Genre", &p.genre),
    field("Tone", &p.tone),
    field("Comparable titles", &p.comps),
    String::new(),
    field("Synopsis", &p.synopsis),
  ]
  .join("\n");
  json!({
    "model": MODEL,
    "max_tokens": 16000,
    "fallbacks": "default",
    "system": SYSTEM,
    "output_config": { "effort": "high", "format": { "type": "json_schema", "schema": schema() } },
    "messages": [{ "role": "user", "content": user }]
  })
}

/// Turns the API's answer into an Opinion, or one of the plain error messages above (never the response text).
pub fn parse_response(status: u16, body: &str) -> Result<Opinion, String> {
  match status {
    200 => {}
    401 | 403 => return Err(BAD_KEY.into()),
    429 | 500..=599 => return Err(BUSY.into()),
    _ => return Err(BAD_ANSWER.into()),
  }
  let v: Value = serde_json::from_str(body).map_err(|_| BAD_ANSWER.to_string())?;
  match v["stop_reason"].as_str() {
    Some("refusal") => return Err(REFUSED.into()),
    Some("end_turn") | None => {}
    Some(_) => return Err(BAD_ANSWER.into()),
  }
  let text = v["content"]
    .as_array()
    .and_then(|blocks| blocks.iter().find(|b| b["type"] == "text"))
    .and_then(|b| b["text"].as_str())
    .ok_or_else(|| BAD_ANSWER.to_string())?;
  let o: Opinion = serde_json::from_str(text).map_err(|_| BAD_ANSWER.to_string())?;
  if !["push", "develop", "backburner"].contains(&o.promise.as_str()) {
    return Err(BAD_ANSWER.into());
  }
  Ok(o)
}

/// Sends the pitch to Claude. Blocking; call it off the main thread.
pub fn ask(key: &str, p: &Pitch) -> Result<Opinion, String> {
  let agent: ureq::Agent = ureq::Agent::config_builder()
    .timeout_global(Some(Duration::from_secs(120)))
    .http_status_as_error(false)
    .build()
    .into();
  let mut resp = agent
    .post(URL)
    .header("x-api-key", key)
    .header("anthropic-version", "2026-10-21")
    .header("anthropic-beta", "server-side-fallback-2026-07-01")
    .header("content-type", "application/json")
    .send_json(request_body(p))
    .map_err(|_| OFFLINE.to_string())?;
  let status = resp.status().as_u16();
  let body = resp.body_mut().read_to_string().map_err(|_| OFFLINE.to_string())?;
  parse_response(status, &body)
}

#[cfg(target_os = "macos")]
mod keychain {
  use security_framework::passwords::{delete_generic_password, get_generic_password, set_generic_password};

  pub fn save(service: &str, account: &str, key: &str) -> bool {
    set_generic_password(service, account, key.as_bytes()).is_ok()
  }
  pub fn load(service: &str, account: &str) -> Option<String> {
    get_generic_password(service, account).ok().and_then(|b| String::from_utf8(b).ok())
  }
  pub fn forget(service: &str, account: &str) -> bool {
    delete_generic_password(service, account).is_ok()
  }
}

#[cfg(not(target_os = "macos"))]
mod keychain {
  pub fn save(_: &str, _: &str, _: &str) -> bool {
    false
  }
  pub fn load(_: &str, _: &str) -> Option<String> {
    None
  }
  pub fn forget(_: &str, _: &str) -> bool {
    false
  }
}

pub fn save_key(key: &str) -> Result<(), String> {
  let key = key.trim();
  if key.is_empty() {
    return Err(NO_KEY.into());
  }
  if keychain::save(SERVICE, ACCOUNT, key) { Ok(()) } else { Err(KEYCHAIN.into()) }
}

pub fn key_present() -> bool {
  keychain::load(SERVICE, ACCOUNT).is_some_and(|k| !k.is_empty())
}

pub fn forget_key() -> Result<(), String> {
  if keychain::forget(SERVICE, ACCOUNT) || !key_present() { Ok(()) } else { Err(KEYCHAIN.into()) }
}

pub fn load_key() -> Result<String, String> {
  keychain::load(SERVICE, ACCOUNT).filter(|k| !k.is_empty()).ok_or_else(|| NO_KEY.to_string())
}

#[cfg(test)]
mod tests {
  use super::*;

  fn pitch() -> Pitch {
    Pitch {
      title: "Saltglass".into(),
      format: "film".into(),
      form: "TV pilot".into(),
      logline: "Two rival glassblowers share one furnace for a winter.".into(),
      genre: "Drama".into(),
      tone: "Wintry".into(),
      comps: "Local Hero".into(),
      synopsis: "Snow closes the harbor road.".into(),
    }
  }

  fn answer(text: &str, stop: &str) -> String {
    serde_json::json!({ "content": [{ "type": "thinking", "thinking": "" }, { "type": "text", "text": text }], "stop_reason": stop }).to_string()
  }

  const GOOD: &str = r#"{"promise":"push","strengths":["A clear rivalry"],"risks":["Familiar setup"],"backers":["A regional film fund"],"next_step":"Write the pilot's first act."}"#;

  #[test]
  fn builds_the_request() {
    let body = request_body(&pitch());
    assert_eq!(body["model"], "claude-opus-5-5");
    assert_eq!(body["max_tokens"], 16000);
    assert_eq!(body["fallbacks"], "default");
    assert_eq!(body["output_config"]["effort"], "high");
    assert_eq!(body["output_config"]["format"]["type"], "json_schema");
    assert_eq!(body["output_config"]["format"]["schema"]["properties"]["promise"]["enum"], serde_json::json!(["push", "develop", "backburner"]));
    assert_eq!(body["output_config"]["format"]["schema"]["additionalProperties"], false);
    assert!(body.get("thinking").is_none());
    assert!(body.get("tool_choice").is_none());
    let user = body["messages"][0]["content"].as_str().unwrap();
    assert!(user.contains("Two rival glassblowers share one furnace for a winter."));
    assert!(user.contains("Snow closes the harbor road."));
    assert!(body["system"].as_str().unwrap().contains("cliché"));
  }

  #[test]
  fn reads_a_good_answer() {
    let o = parse_response(200, &answer(GOOD, "end_turn")).unwrap();
    assert_eq!(o, Opinion { promise: "push".into(), strengths: vec!["A clear rivalry".into()], risks: vec!["Familiar setup".into()], backers: vec!["A regional film fund".into()], next_step: "Write the pilot's first act.".into() });
  }

  #[test]
  fn names_each_failure() {
    let code = |r: Result<Opinion, String>| r.unwrap_err().split(':').next().unwrap().to_string();
    assert_eq!(code(parse_response(401, "{}")), "BadKey");
    assert_eq!(code(parse_response(403, "{}")), "BadKey");
    assert_eq!(code(parse_response(429, "{}")), "Busy");
    assert_eq!(code(parse_response(529, "{}")), "Busy");
    assert_eq!(code(parse_response(500, "{}")), "Busy");
    assert_eq!(code(parse_response(200, &answer("", "refusal"))), "Refused");
    assert_eq!(code(parse_response(200, &answer("not json", "end_turn"))), "BadAnswer");
    assert_eq!(code(parse_response(200, &answer(&GOOD.replace("push", "maybe"), "end_turn"))), "BadAnswer");
    assert_eq!(code(parse_response(200, "<html>")), "BadAnswer");
    assert_eq!(code(parse_response(400, "{}")), "BadAnswer");
  }

  #[test]
  fn never_puts_the_key_in_an_error() {
    let key = "sk-ant-secret-123";
    let body = format!(r#"{{"error":{{"message":"invalid x-api-key {key}"}}}}"#);
    for status in [400, 401, 429, 500] {
      assert!(!parse_response(status, &body).unwrap_err().contains(key));
    }
    assert_eq!(MESSAGES.iter().filter(|m| m.contains("sk-")).count(), 0);
  }
}
