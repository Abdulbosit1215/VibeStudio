# VibeStudio MCP server in a container.
#
# Runs `vibestudio mcp`, the stdio MCP server, so directories such as Glama can start it and list
# its tools. For everyday use, install it with `npm install --global vibestudio-mcp` instead: the
# studio opens your project folders and a browser, which a container cannot reach without mounts.
#
#   docker build -t vibestudio-mcp .
#   docker run -i --rm vibestudio-mcp
#
# To give the tools a project, mount it and pass it as the project folder:
#   docker run -i --rm -v "$PWD:/project" vibestudio-mcp mcp --project /project

# Build stage: compile the server, CLI, studio UI and the MCP Apps view.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

# Runtime stage: production dependencies, the build output and the agent skills only.
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY skills ./skills
USER node
ENTRYPOINT ["node", "dist/cli.js"]
CMD ["mcp"]
