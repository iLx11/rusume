fn main() {
    // Derive the advertised tools from the editor's actual input validator.
    println!("cargo:rerun-if-changed=../src/control-schema.mjs");
    let out = std::path::PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    for kind in ["read", "edit"] {
        let schema = std::process::Command::new("node")
        .args(["--input-type=module", "-e", r#"
          import { z } from 'zod';
          import { readFields, editFields } from '../src/control-schema.mjs';
          process.stdout.write(JSON.stringify(z.toJSONSchema(z.strictObject(process.argv[1] === 'read' ? readFields : editFields), {io:'input'})));
      "#, kind])
        .output().expect("Node.js is required to build Folio");
        assert!(
            schema.status.success(),
            "{}",
            String::from_utf8_lossy(&schema.stderr)
        );
        std::fs::write(out.join(format!("{kind}-schema.json")), schema.stdout).unwrap();
    }
    tauri_build::build()
}
