require("dotenv").config({ path: require("node:path").resolve(__dirname, "../.env") });

const express = require("express");
const { createApp } = require("./createApp");

const app = createApp({ app: express() });
const port = process.env.PORT || 3001;

if (require.main === module) {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

module.exports = app;
