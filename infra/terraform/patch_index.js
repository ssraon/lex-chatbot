const fs = require('fs');
let code = fs.readFileSync('infra/lambda/index.mjs', 'utf8');

const newCode = code.replace(
  '  if (intentName === "TopZipIntent") {',
  `  if (intentName === "FilerDetailsIntent") {
    let rawFilerId = event?.sessionState?.intent?.slots?.FilerId?.value?.interpretedValue;
    if (!rawFilerId) {
       return close(intentName, "Please provide a valid Filer ID.");
    }
    
    // Convert to number or string matching dataset. Let's try matching as string.
    rawFilerId = String(rawFilerId).trim();

    const raw = fs.readFileSync(DATA_FILE, "utf8");
    const rows = JSON.parse(raw);
    
    // Find first matching record
    const record = rows.find(r => String(r.filer_id) === rawFilerId);
    if (record) {
      return close(
        intentName,
        \`Filer: \${record.filer_name}, Donor: \${record.donor_name}, Amount: \$\${Number.parseFloat(record.amount).toFixed(2)}\`
      );
    } else {
      return close(
        intentName,
        \`No details found for Filer ID \${rawFilerId}.\`
      );
    }
  }

  if (intentName === "TopZipIntent") {`
);

fs.writeFileSync('infra/lambda/index.mjs', newCode);
console.log("Patched");
