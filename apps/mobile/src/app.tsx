import { getHealth, serverFetch } from "@lumen/api-client";
import type { HealthOutput } from "@lumen/api-client";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

const baseUrl = process.env.EXPO_PUBLIC_SERVER_URL ?? "http://localhost:8787";
const toServer = serverFetch(baseUrl);

type Connection =
  | { state: "connecting" }
  | { state: "connected"; health: HealthOutput }
  | { state: "failed"; message: string };

export function App() {
  const connection = useConnection();
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Text style={styles.title}>lumen</Text>
      <Text>{describe(connection)}</Text>
    </View>
  );
}

function useConnection(): Connection {
  const [connection, setConnection] = useState<Connection>({ state: "connecting" });

  useEffect(() => {
    const controller = new AbortController();
    const connect = async () => {
      try {
        const { data } = await getHealth({ signal: controller.signal }, toServer);
        if (!controller.signal.aborted) setConnection({ state: "connected", health: data });
      } catch (error) {
        if (!controller.signal.aborted) setConnection({ state: "failed", message: String(error) });
      }
    };
    void connect();
    return () => controller.abort();
  }, []);

  return connection;
}

function describe(connection: Connection): string {
  switch (connection.state) {
    case "connecting":
      return "接続中…";
    case "connected":
      return `サーバ: ${connection.health.status}`;
    case "failed":
      return `${baseUrl} に接続できません\n${connection.message}`;
    default:
      return connection satisfies never;
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    padding: 24,
    backgroundColor: "#fff",
  },
  title: { fontSize: 32, fontWeight: "600" },
});
