# syntax=docker/dockerfile:1

FROM golang:1.26-alpine AS build
WORKDIR /src

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 go build -o /out/media-microservice ./cmd/media-microservice

FROM alpine:3.20
RUN apk add --no-cache ffmpeg ca-certificates tzdata

WORKDIR /app
COPY --from=build /out/media-microservice /app/media-microservice

RUN mkdir -p /static /logs .uploads

ENV MEDIA_PORT=8096
EXPOSE 8096

ENTRYPOINT ["/app/media-microservice"]