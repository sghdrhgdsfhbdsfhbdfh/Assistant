"use strict";

class SseHub {
  constructor() {
    this.clients = new Set();
  }

  add(response) {
    this.clients.add(response);
    response.write(": connected\n\n");
    response.on("close", () => {
      this.clients.delete(response);
    });
  }

  send(response, payload) {
    response.write(`data: ${JSON.stringify(payload)}\n\n`);
  }

  broadcast(payload) {
    for (const client of this.clients) {
      this.send(client, payload);
    }
  }

  count() {
    return this.clients.size;
  }
}

module.exports = { SseHub };
