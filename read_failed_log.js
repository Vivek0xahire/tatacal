const fs = require('fs');
try {
  let content;
  try {
     content = fs.readFileSync('failed_build_logs.json', 'ucs2');
  } catch {
     content = fs.readFileSync('failed_build_logs.json', 'utf8');
  }
  const build = JSON.parse(content.trim());
  
  if (build.error) {
      console.log('Build Error:', build.error.message);
  }
  
  // Try to find logs or error details
  // Note: standard build view json might not have full gradle logs unless we request them or they are in a specific field.
  // Using the 'logs' url might be necessary, but let's check what's here.
  console.log('Status:', build.status);
  console.log('Logs URL:', build.logsUrl);
  
} catch (e) {
  console.error(e);
}
