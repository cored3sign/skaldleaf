//! Holds a window close or app quit until the page has saved what's pending (the draft's autosave).

use std::sync::atomic::{AtomicBool, Ordering};

#[derive(Default)]
pub struct QuitGate {
  asked: AtomicBool,
  released: AtomicBool,
}

impl QuitGate {
  /// True while the exit should wait for the page.
  pub fn hold(&self) -> bool {
    !self.released.load(Ordering::SeqCst)
  }

  /// True only the first time: that's when the page is asked to save and the fallback timer starts.
  pub fn ask(&self) -> bool {
    !self.asked.swap(true, Ordering::SeqCst)
  }

  /// The page is done (or the fallback fired): let the exit through.
  pub fn release(&self) {
    self.released.store(true, Ordering::SeqCst);
  }
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn holds_until_released() {
    let gate = QuitGate::default();
    assert!(gate.hold());
    gate.release();
    assert!(!gate.hold());
  }

  #[test]
  fn asks_the_page_once() {
    let gate = QuitGate::default();
    assert!(gate.ask());
    assert!(!gate.ask());
  }
}
